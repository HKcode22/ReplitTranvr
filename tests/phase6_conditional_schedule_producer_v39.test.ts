/** Offline compiler, role/IPC, workflow and zero-yield contracts. All keys,
 * policies, clocks and DB replies in this file are synthetic test fixtures. */
import {describe,it,expect,vi} from "vitest";
import {createHash,generateKeyPairSync} from "node:crypto";
import {mkdtempSync,readFileSync,realpathSync,rmSync,symlinkSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {compileP6ConditionalSchedulePolicy,deriveP6ConditionalPostEnvironment,prepareP6OptionalWitnessedPostEnvironment,conditionalPostPolicyCommitment,P6_CONDITIONAL_POST_REVIEW_PATH} from "../server/lib/disruption/phase6ConditionalSchedulePolicyCompiler_v39";
import {hashPhase7DurableCandidate as hash} from "../server/lib/disruption/phase7DurableDerivedBundleCandidate_v39";
import {readP6ConditionalSchedulePolicyFromEnv} from "../server/lib/disruption/phase6ConditionalScheduleReceipts_v39";
import {openP6AutomaticConditionalParentAuthority,readP6AutomaticConditionalParentDisposition,p6AutomaticConditionalParentAllows} from "../server/lib/disruption/phase6ReviewedConditionalParentAuthority_v39";
import {classifyP6StoredPostParentPacketTier,chooseP6PostRoutes} from "../scripts/v39_phase6_stored_post_child_dispatcher_v39.mjs";
import {conditionalPhysicalPostRequestSha} from "../server/lib/disruption/phase6ConditionalPostRequestBinding_v39";
import {readP7RestrictedSourceClock,waitP7RestrictedSourceClockUntil} from "../server/lib/disruption/phase7ExactSourcePreProofProducer_v39";
import {readP5SignedConditionalServiceReview} from "../server/lib/disruption/phase5ConditionalBoundSourceReview_v39";
import {prepareP6ConditionalPostRuntime} from "../scripts/v39_phase6_conditional_post_runtime_v39";
import {projectP7LocalRoleEnvironment} from "../scripts/v39_phase7_local_pre_evidence_roles_v39";
import {runConditionalCommission,conditionalCommissionFailure} from "../scripts/v39_phase5b_conditional_post_commission_v39";
import {p6ConditionalExecutionPhysicalObservability} from "../scripts/v39_phase6_private_post_existing_v0083_child_v39";
import {postSocketPaths,openP7LocalConditionalPostTransport,listenP7PostRole,callP7PostRole} from "../server/lib/disruption/phase7LocalPrivatePostHandoff_v39";
import {requirePhase7PostConsumer} from "../server/lib/disruption/phase7PostPreservationBridge_v39";
import {assertP6ConditionalCommittedRecoveryScope,assertP6ConditionalReadinessClock,preflightP7ConditionalBundleStore,openP6ConditionalPostReadResources,conditionalRestrictedReaderUrl} from "../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39";
import {withP6DayEpochReadSnapshot} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";
import {publishP6OneConditionalPost,buildP6ConditionalPostPacket,P6ConditionalPostPlanningUnavailable} from "../server/lib/disruption/phase6ConditionalPostSignedPublication_v39";
import {phase6StandaloneT6PostFixture} from "./fixtures/phase6_standalone_t6_post_fixture_v39";
import {p6ReviewedPolicyMatchesRuntime,P6_PHASE5B_REVIEWED_POLICY_ANCHOR} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
import {privateP6StandaloneT6PreReviewEnvelope} from "../server/lib/disruption/phase6StandaloneT6ScheduleReceipts_v39";
const commissionGit=vi.hoisted(()=>({head:""}));
vi.mock("node:child_process",async original=>{
 const actual=await original<any>();
 return {...actual,execFileSync:(...a:any[])=>commissionGit.head&&a[0]==="git"&&JSON.stringify(a[1])==='["rev-parse","HEAD"]'?commissionGit.head+"\n":actual.execFileSync(...a)};
});
const publication=vi.hoisted(()=>({active:false,page:null as any,current:null as any,read:vi.fn(),native:vi.fn(),clock:null as string|null,
 recovery:false,existing:vi.fn(),append:vi.fn(),receipt:vi.fn(),publishIndex:vi.fn()}));
vi.mock("../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs",async original=>{
 const actual=await original<any>();return {...actual,readP6DayEpochRestrictedReaderClock:(...a:any[])=>publication.active&&publication.clock?Promise.resolve(publication.clock):actual.readP6DayEpochRestrictedReaderClock(...a),
  publishP6DayEpochIndexRevisionOnce:(...a:any[])=>publication.recovery?publication.publishIndex(...a):actual.publishP6DayEpochIndexRevisionOnce(...a)};
});
vi.mock("../server/lib/disruption/phase6NativePostSignedPublication_v39.mjs",async original=>{
 const actual=await original<any>();return {...actual,
  verifyP6NativePostDelegation:(...a:any[])=>publication.active?publication.native(...a):actual.verifyP6NativePostDelegation(...a),
  readP6CurrentPostPublicationDay:(...a:any[])=>publication.active?publication.read(...a):actual.readP6CurrentPostPublicationDay(...a),
  assertP6CurrentPostPublicationDay:(...a:any[])=>publication.active?a[0].index.privateParsedIndex:actual.assertP6CurrentPostPublicationDay(...a),
  readP6ExistingPostAtPath:(...a:any[])=>publication.recovery?publication.existing(...a):actual.readP6ExistingPostAtPath(...a),
  buildP6PostDayAppend:(...a:any[])=>publication.recovery?publication.append(...a):actual.buildP6PostDayAppend(...a)};
});
vi.mock("../server/lib/disruption/phase6PrivateSourcePostReadOnce_v39.mjs",async original=>{
 const actual=await original<any>();return {...actual,readP6PrivateSourcePostOnce:(...a:any[])=>publication.recovery?publication.receipt(...a):actual.readP6PrivateSourcePostOnce(...a)};
});
vi.mock("../server/lib/disruption/phase6PostNativePreCandidateReadOnce_v39.mjs",async original=>{
 const actual=await original<any>();return {...actual,readP6ActualConditionalT6PostPreCandidatePage:(...a:any[])=>publication.active?Promise.resolve(publication.page):actual.readP6ActualConditionalT6PostPreCandidatePage(...a)};
});
const sha=(x:string|Buffer)=>createHash("sha256").update(x).digest("hex"),b64=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString("base64");
function key(){const k=generateKeyPairSync("ed25519");return {...k,pem:k.publicKey.export({format:"pem",type:"spki"}).toString(),fp:sha(k.publicKey.export({format:"der",type:"spki"}))};}
function fixture(){
 const keys=Array.from({length:6},key),scope=JSON.parse(readFileSync(P6_CONDITIONAL_POST_REVIEW_PATH,"utf8")),code="b".repeat(40);
 const contract={sourceToReleaseMappingExpiryHours:24,researchExpiryUtc:"2036-01-01T00:00:00.000Z"},profile={mappingExpiryHours:24},dispositions:any[]=[];
 const review={schema:"v39.phase7.prospective-pre-preservation-review.v1",manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256,
  contractSha256:hash(contract),profileSha256:hash(profile),dispositionsSha256:hash(dispositions),mappingHours:24,researchExpiryUtc:contract.researchExpiryUtc,approvedForPreDurableStorage:true,boundedSameLegLinkApproved:true};
 const pre={contract,profile,dispositions,review,reviewSha256:hash(review)};
 const native={schema:"v39.phase6.native-post-physical-window-policy.v1",independentPostRequestGeometryApproved:true,delegatedPostPacketAndDayAppendApproved:true,
  independentSourceContentsUseAndRESTReleaseAttested:true,independentProviderContentRetentionApproved:true,expectedApiUnitsPerGet:2,reviewedCodeSha:code,
  manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256,calendarSha256:sha("synthetic calendar"),releaseSha256:sha("synthetic release"),
  queryReviewerFingerprintSha256:keys[3].fp,dayReviewerFingerprintSha256:keys[4].fp,postReviewerFingerprintSha256:keys[5].fp,
  validFromUtc:"2035-11-24T00:00:00.000Z",validUntilUtc:"2035-12-31T00:00:00.000Z"};
 const post={schema:"v39.phase7.independent-post-settlement-policy.v1",independentBoundedSettlementApproved:true,unverifiedLabelDisposition:"CENSOR_AFTER_REVIEWED_POST_OBSERVATION",
  manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256,prePolicySha256:pre.reviewSha256,contractSha256:hash(contract),profileSha256:hash(profile),nativePostPolicySha256:sha(JSON.stringify(native)),
  sourceParityReviewSha256:sha("synthetic source parity"),reconstructionReviewSha256:sha("synthetic reconstruction"),associationReviewSha256:sha("synthetic association"),
  validFromUtc:"2035-11-24T01:00:00.000Z",validUntilUtc:"2035-12-30T00:00:00.000Z"};
 const daily={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:code,
  manifestSha256:scope.manifestSha256,rightsSha256:scope.rightsSha256,calendarSha256:native.calendarSha256,releaseSha256:native.releaseSha256,
  conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:scope.rightsSha256,protocolSha256:sha("synthetic protocol"),externalContentUseReviewSha256:sha("synthetic separate content review")},
  conditionalLaterPermitReview:{schema:"v39.phase5.conditional-later-permit-review-delegation.v1",approved:true,protocolSha256:sha("synthetic protocol"),externalContentUseReviewSha256:sha("synthetic separate content review"),
   standaloneNoT24ProtocolSha256:null,reviewerFingerprintSha256:keys[1].fp,validFromUtc:"2035-11-24T02:00:00.000Z",validUntilUtc:"2035-12-29T00:00:00.000Z"},
  nativeLaterReview:{t24Custody:{independentT24CustodyTrustApproved:true}}};
 const env:NodeJS.ProcessEnv={V39_P5_MANIFEST_SHA256:scope.manifestSha256,V39_P5_RIGHTS_SHA256:scope.rightsSha256,V39_P5_APPROVED_CODE_SHA:code,V39_P5_POST_APPROVED_CODE_SHA:code,
  P6_PHASE7_PRE_POLICY_BASE64:b64(pre),P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256:pre.reviewSha256,P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:keys[0].fp,
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:keys[1].fp,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:Buffer.from(keys[1].pem).toString("base64"),
  P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256:keys[2].fp,P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(keys[2].pem).toString("base64")};
 for(const [stem,p] of [["P6_NATIVE_POST_POLICY",native],["P6_PHASE7_POST_PRESERVATION_POLICY",post],["P6_NONPAID_DAILY_POLICY",daily]] as const){env[stem+"_BASE64"]=b64(p);env[stem+"_SHA256"]=sha(JSON.stringify(p));}
 return {env,keys,scope,pre,native,post,daily};
}
function change(env:NodeJS.ProcessEnv,stem:string,patch:Record<string,unknown>){const p={...JSON.parse(Buffer.from(env[stem+"_BASE64"]!,"base64").toString()),...patch};return {...env,[stem+"_BASE64"]:b64(p),[stem+"_SHA256"]:sha(JSON.stringify(p))};}

it("F007/F011/F048 exact main push may reuse historical study trust only inside nonpaid conditional commissioning",()=>{
 const head="7".repeat(40),base={
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_RUN_ATTEMPT:"1",
  GITHUB_SHA:head,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head,GITHUB_EVENT_NAME:"push",
  GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5b-conditional-post-commission.yml@refs/heads/main",
  P6_CONDITIONAL_POST_CONFIRM:"VERIFY_PROSPECTIVE_CONDITIONAL_POST_COMMISSION_NO_PROVIDER",
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",P6_PRIVATE_POST_PARENT_ENABLED:"false",P5_POST_AUTO_DISPATCH_ENABLED:"false"
 };
 expect(p6ReviewedPolicyMatchesRuntime(base,P6_PHASE5B_REVIEWED_POLICY_ANCHOR)).toBe(true);
 for(const patch of [
  {GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/other.yml@refs/heads/main"},
  {P6_CONDITIONAL_POST_CONFIRM:"PUBLISH_ONE_PROSPECTIVE_CONDITIONAL_POST_NO_PROVIDER"},
  {ADB_AUTO_COLLECT:"1"},{V39_PHASE6_PROCESS_ARMED:"1"},{P6_PRIVATE_POST_PARENT_ENABLED:"true"},
  {P5_POST_AUTO_DISPATCH_ENABLED:"true"},{GITHUB_EVENT_NAME:"pull_request"},{GITHUB_SHA:"8".repeat(40)}
 ]) expect(p6ReviewedPolicyMatchesRuntime({...base,...patch},P6_PHASE5B_REVIEWED_POLICY_ANCHOR)).toBe(false);
});

describe("exact protected prospective conditional compiler",()=>{
 it("deterministically binds existing policies, all six keys and unchanged frozen science",()=>{
  const f=fixture(),before=JSON.stringify(f.env),a=compileP6ConditionalSchedulePolicy(f.env),b=compileP6ConditionalSchedulePolicy(f.env);
  expect(a.policyBytes.equals(b.policyBytes)).toBe(true);expect(JSON.stringify(f.env)).toBe(before);
  expect(a.policy.pairPolicy).toMatchObject({preSignerSpkiSha256:f.keys[1].fp,postSignerSpkiSha256:f.keys[2].fp,effectiveUtc:"2035-11-24T02:00:00.000Z",expiresUtc:"2035-12-29T00:00:00.000Z",witnessedFrozenT24RetimeApproved:true});
  expect(a.policy).toMatchObject({physicalGateOutApproved:false,sourceMappingPersisted:false,firstRunDayIndex:5,lastRunDayIndex:31,conditionalEndpointReviewSha256:sha(readFileSync(P6_CONDITIONAL_POST_REVIEW_PATH))});
  expect(a.policy.requestPolicy).toMatchObject({prearmLeadSeconds:900,dispatchLeadSeconds:300,dispatchWindowSeconds:240,maximumGroupsPerRequest:1,automaticPostParentApproved:false,existingV0083OutcomeReservationRequired:true});
  expect(a.preProofReviewerFingerprintSha256).toBe(f.keys[0].fp);
  expect(a.policyCommitmentSha256).toBe(conditionalPostPolicyCommitment(a.policySha256));
  expect(a.policyBytes.toString()).not.toContain("PRIVATE KEY");
 });
 it("standalone PRE coexistence does not change the existing witnessed pair policy or permit standalone labels",()=>{
  const f=fixture(),standalone=sha("separately reviewed future standalone"),
   delegation={...f.daily.conditionalLaterPermitReview,standaloneNoT24ProtocolSha256:standalone},
   scope={protocolSha256:delegation.protocolSha256,externalContentUseReviewSha256:delegation.externalContentUseReviewSha256,
    independentlyApprovedStandaloneProtocolSha256:standalone};
  const e=change(f.env,"P6_NONPAID_DAILY_POLICY",{conditionalLaterPermitReview:delegation,nativeLaterReview:{
   ...f.daily.nativeLaterReview,conditionalLaterDayAppendPolicy:{conditionalLaterPreScope:scope}
  }});
  expect(compileP6ConditionalSchedulePolicy(e).policyBytes).toEqual(compileP6ConditionalSchedulePolicy(f.env).policyBytes);
  const bad=change(e,"P6_NONPAID_DAILY_POLICY",{conditionalLaterPermitReview:{...delegation,standaloneNoT24ProtocolSha256:sha("unmatched")}});
  expect(()=>compileP6ConditionalSchedulePolicy(bad)).toThrow("PROSPECTIVE_CONDITIONAL_PRE_POLICY");
 });
 it("S012/T224 opens the real standalone POST resources without T24 custody but refuses witnessed preflight",async()=>{
  const f=fixture(),standalone=sha("independently reviewed standalone"),delegation={...f.daily.conditionalLaterPermitReview,standaloneNoT24ProtocolSha256:standalone};
  const scope={protocolSha256:delegation.protocolSha256,externalContentUseReviewSha256:delegation.externalContentUseReviewSha256,independentlyApprovedStandaloneProtocolSha256:standalone};
  const e=change(f.env,"P6_NONPAID_DAILY_POLICY",{conditionalLaterPermitReview:delegation,nativeLaterReview:{conditionalLaterDayAppendPolicy:{conditionalLaterPreScope:scope}}});
  expect(()=>compileP6ConditionalSchedulePolicy(e)).toThrow("PROSPECTIVE_CONDITIONAL_PRE_POLICY");
  const c=compileP6ConditionalSchedulePolicy(e,undefined,true);
  expect(c.witnessedT24CustodyApproved).toBe(false);
  expect(c.policyBytes).toEqual(compileP6ConditionalSchedulePolicy(f.env).policyBytes);
  const url=(login:string)=>"postgresql://"+login+":synthetic@ep-test-pooler.example.neon.tech/neondb?sslmode=require";
  const active={...e,ADB_AUTO_COLLECT:"0",P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:c.policyCommitmentSha256,
   P6_PHASE7_PRIVATE_REVIEW_TRANSPORT_APPROVED:"1",P6_PHASE7_PRIVATE_REVIEW_READER_LOGIN:"phase6_private_reader_login_fixture",
   V39_P5_SOURCE_DATABASE_URL:url("phase5_p5_source_login_20261108"),
   P6_PRIVATE_READER_DATABASE_URL:url("phase6_private_reader_login_fixture"),P6_PHASE7_POST_SCOPED_DATABASE_URL:url("phase7_post_scoped_prod20261120")};
  expect(deriveP6ConditionalPostEnvironment(active,true).P6_CONDITIONAL_POST_POLICY_SHA256).toBe(c.policySha256);
  // Exercise the actual launcher's role projection, not just the compiler.
  const lane={...active,GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
   GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-day-source-child-dispatch.yml@refs/heads/main",
   GITHUB_RUN_ID:"123456",GITHUB_SHA:f.env.V39_P5_APPROVED_CODE_SHA,P5_SOURCE_BATCH_RUN_DAY_INDEX:"5",
   P5_SOURCE_CHILD_EXPECTED_QUERY_DIGEST:sha("query"),V39_P5_RELEASE_SHA256:f.native.releaseSha256,V39_P5_PROVIDER_CONTRACT_SHA256:sha("provider contract"),
   V39_PHASE6_PROCESS_ARMED:"0",P6_PHASE7_PRE_SAME_RUNNER_HANDOFF_APPROVED:"1",RUNNER_TRACKING_ID:"synthetic-runner",
   P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64:Buffer.from(f.keys[1].privateKey.export({format:"pem",type:"pkcs8"})).toString("base64"),
   P6_PHASE7_PRE_REFERENCE_LINK_POLICY_BASE64:b64({synthetic:true}),P6_PHASE7_PRE_REFERENCE_LINK_POLICY_SHA256:sha("link"),
   P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1"};
  const projected=projectP7LocalRoleEnvironment(lane,"lane");
  expect(projected.P6_CONDITIONAL_POST_POLICY_SHA256).toBeUndefined();
  expect(projected.P6_CONDITIONAL_POST_POLICY_BASE64).toBeUndefined();
  expect(projected.P6_PHASE7_POST_SCOPED_DATABASE_URL).toBeUndefined();
  expect(projected.P6_PRIVATE_PUBLISHER_DATABASE_URL).toBeUndefined();
  // The optional lane request must derive the same independently reviewed
  // paired policy from the restricted projection before issuing its receipt.
  const paired=deriveP6ConditionalPostEnvironment(projected,true);
  expect(paired.P6_CONDITIONAL_POST_POLICY_SHA256).toBe(c.policySha256);
  expect(paired.P6_CONDITIONAL_POST_POLICY_BASE64).toBe(c.policyBytes.toString("base64"));
  expect(()=>deriveP6ConditionalPostEnvironment(projectP7LocalRoleEnvironment({...lane,P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:sha("wrong")},"lane"),true)).toThrow("EXACT_ACTIVATION_COMMITMENT");
  expect(()=>deriveP6ConditionalPostEnvironment(projectP7LocalRoleEnvironment(change(lane,"P6_NONPAID_DAILY_POLICY",{nativeLaterReview:{}}),"lane"),true)).toThrow("PROSPECTIVE_CONDITIONAL_PRE_POLICY");
  const resources=openP6ConditionalPostReadResources(active);
  try{expect(resources.compiled.witnessedT24CustodyApproved).toBe(false);
   const privateUrl=new URL(resources.privateReader.options.connectionString!);
   const scopedUrl=new URL(resources.scoped.options.connectionString!);
   expect(privateUrl.hostname).toBe("ep-test.example.neon.tech");
   expect(scopedUrl.hostname).toBe("ep-test-pooler.example.neon.tech");
   expect(privateUrl.searchParams.get("sslmode")).toBe("verify-full");
   expect(scopedUrl.searchParams.get("sslmode")).toBe("verify-full");
   await expect(resources.preflight()).rejects.toThrow("WITNESSED_T24_CUSTODY_NOT_APPROVED");
   const bad=change(e,"P6_NONPAID_DAILY_POLICY",{conditionalLaterPermitReview:{...delegation,standaloneNoT24ProtocolSha256:sha("unmatched")}});
   expect(()=>compileP6ConditionalSchedulePolicy(bad,undefined,true)).toThrow("PROSPECTIVE_CONDITIONAL_PRE_POLICY");
   expect(()=>compileP6ConditionalSchedulePolicy(change(f.env,"P6_NONPAID_DAILY_POLICY",{nativeLaterReview:{}}),undefined,true)).toThrow("PROSPECTIVE_CONDITIONAL_PRE_POLICY");
  }finally{await resources.close()}
 });
 it("S012/T224 actual commission key modes accept independently approved standalone without T24, but never an unapproved route",async()=>{
  const f=fixture(),standalone=sha("reviewed standalone commission"),delegation={...f.daily.conditionalLaterPermitReview,standaloneNoT24ProtocolSha256:standalone};
  const scope={protocolSha256:delegation.protocolSha256,externalContentUseReviewSha256:delegation.externalContentUseReviewSha256,independentlyApprovedStandaloneProtocolSha256:standalone};
  const e=change(f.env,"P6_NONPAID_DAILY_POLICY",{conditionalLaterPermitReview:delegation,nativeLaterReview:{conditionalLaterDayAppendPolicy:{conditionalLaterPreScope:scope}}});
  const head="b".repeat(40),env={...e,GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",
   GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_ACTOR:"HKcode22",GITHUB_TRIGGERING_ACTOR:"HKcode22",
   GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5b-conditional-post-commission.yml@refs/heads/main",
   GITHUB_SHA:head,GITHUB_RUN_ID:"12345",GITHUB_TOKEN:"synthetic",P6_CONDITIONAL_POST_EXPECTED_MAIN_SHA:head,
   P6_CONDITIONAL_POST_CONFIRM:"VERIFY_PROSPECTIVE_CONDITIONAL_POST_COMMISSION_NO_PROVIDER",P6_PRIVATE_POST_PARENT_ENABLED:"false",
   P5_POST_AUTO_DISPATCH_ENABLED:"false",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"};
  commissionGit.head=head;vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:true,json:async()=>({object:{sha:head}})}));
  try{
   const pem=(i:number)=>Buffer.from(f.keys[i].privateKey.export({format:"pem",type:"pkcs8"})).toString("base64");
   const pre={...env,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64:pem(1)};
   const post={...env,P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:pem(2)};
   for(const [mode,input] of [["pre-key",pre],["post-key",post]] as const)
    await expect(runConditionalCommission(input,mode)).resolves.toMatchObject({status:"EXISTING_CONDITIONAL_REVIEW_KEY_CUSTODY_VERIFIED",role:mode,providerCalls:0,databaseWrites:0,signaturesIssued:0});
   const bad=change(pre,"P6_NONPAID_DAILY_POLICY",{conditionalLaterPermitReview:{...delegation,standaloneNoT24ProtocolSha256:sha("wrong")}});
   await expect(runConditionalCommission(bad,"pre-key")).rejects.toThrow("PROSPECTIVE_CONDITIONAL_PRE_POLICY");
   await expect(runConditionalCommission({...pre,P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64:pem(2)},"pre-key")).rejects.toThrow("DISTINCT_KEY_CUSTODY");
   await expect(runConditionalCommission({...pre,V39_PHASE6_PROCESS_ARMED:"1"},"pre-key")).rejects.toThrow("EXACT_NONPAID_MAIN_OWNER_SCOPE");
   const push={...pre,GITHUB_EVENT_NAME:"push"};
   await expect(runConditionalCommission(push,"pre-key")).resolves.toMatchObject({status:"EXISTING_CONDITIONAL_REVIEW_KEY_CUSTODY_VERIFIED",role:"pre-key",providerCalls:0,databaseWrites:0,signaturesIssued:0});
  }finally{commissionGit.head="";vi.unstubAllGlobals()}
 });
 it("requires exact activation commitment and emits only the internal in-memory policy",()=>{
  const {env}=fixture(),c=compileP6ConditionalSchedulePolicy(env);
  expect(deriveP6ConditionalPostEnvironment(env)).toBe(env);
  expect(()=>deriveP6ConditionalPostEnvironment({...env,P6_CONDITIONAL_POST_POLICY_BASE64:b64({unreviewed:true})})).toThrow("UNREVIEWED_POLICY_INJECTION");
  expect(()=>deriveP6ConditionalPostEnvironment({...env,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:sha("wrong")})).toThrow("EXACT_ACTIVATION_COMMITMENT");
  const e=deriveP6ConditionalPostEnvironment({...env,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:c.policyCommitmentSha256});
  expect(readP6ConditionalSchedulePolicyFromEnv(e).policySha256).toBe(c.policySha256);expect(env.P6_CONDITIONAL_POST_POLICY_BASE64).toBeUndefined();
  expect(()=>deriveP6ConditionalPostEnvironment({...e,P6_CONDITIONAL_POST_POLICY_SHA256:sha("replacement")})).toThrow("POLICY_INJECTION");
 });
 it("nonpaid commissioning can verify future policy without changing its effective clock or production admission",()=>{
  const {env}=fixture(),p=compileP6ConditionalSchedulePolicy(env).policy,e={P6_CONDITIONAL_POST_CONFIRM:"VERIFY_PROSPECTIVE_CONDITIONAL_POST_COMMISSION_NO_PROVIDER",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0"},before="2035-11-23T12:00:00.000Z",final="2035-11-23T12:01:00.000Z",old=JSON.stringify(p);
  expect(assertP6ConditionalReadinessClock(e,p,before,before,final,"NONPAID_COMMISSION")).toBe(final);expect(JSON.stringify(p)).toBe(old);
  expect(()=>assertP6ConditionalReadinessClock(e,p,before,before,final)).toThrow("COMPLETED_POLICY_CLOCK");
  const active=p.pairPolicy.effectiveUtc;expect(assertP6ConditionalReadinessClock(e,p,active,active,active)).toBe(active);
  for(const patch of [{V39_PHASE6_PROCESS_ARMED:"1"},{P6_CONDITIONAL_POST_CONFIRM:"PUBLISH_ONE_PROSPECTIVE_CONDITIONAL_POST_NO_PROVIDER"},{AERODATABOX_API_KEY:"synthetic"},{P5_V39_OTHER_REST_RESERVE_DATABASE_URL:"synthetic"}])expect(()=>assertP6ConditionalReadinessClock({...e,...patch},p,before,before,final,"NONPAID_COMMISSION")).toThrow("COMMISSION_READONLY");
  expect(()=>assertP6ConditionalReadinessClock(e,p,p.pairPolicy.expiresUtc,p.pairPolicy.expiresUtc,p.pairPolicy.expiresUtc,"NONPAID_COMMISSION")).toThrow("COMPLETED_POLICY_CLOCK");
  expect(()=>assertP6ConditionalReadinessClock(e,p,before,before,"2035-11-23T12:02:00.001Z","NONPAID_COMMISSION")).toThrow("COMPLETED_POLICY_CLOCK");
 });
 it.each(["pre-post alias","proof-lane alias","public key drift","native key alias"])("refuses %s before opening a database",which=>{
  const f=fixture();let e={...f.env};
  if(which==="pre-post alias")e.P6_PHASE7_POST_OUTCOME_REVIEWER_FINGERPRINT_SHA256=f.keys[1].fp;
  if(which==="proof-lane alias")e.P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256=f.keys[1].fp;
  if(which==="public key drift")e.P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64=Buffer.from(f.keys[0].pem).toString("base64");
  if(which==="native key alias"){e=change(e,"P6_NATIVE_POST_POLICY",{postReviewerFingerprintSha256:f.keys[2].fp});e=change(e,"P6_PHASE7_POST_PRESERVATION_POLICY",{nativePostPolicySha256:e.P6_NATIVE_POST_POLICY_SHA256});}
  expect(()=>compileP6ConditionalSchedulePolicy(e)).toThrow(/SIX_DISTINCT|PUBLIC_KEY_PIN/);
 });
 it.each(["post-contract","daily-approval","conditional-witness","standalone","protocol"])("refuses %s authority drift",which=>{
  const f=fixture();let e={...f.env};
  if(which==="post-contract")e=change(e,"P6_PHASE7_POST_PRESERVATION_POLICY",{contractSha256:sha("other")});
  if(which==="daily-approval")e=change(e,"P6_NONPAID_DAILY_POLICY",{delegatedDailyPacketProductionApproved:false});
  if(which==="conditional-witness")e=change(e,"P6_NONPAID_DAILY_POLICY",{nativeLaterReview:{t24Custody:{independentT24CustodyTrustApproved:false}}});
  if(which==="standalone")e=change(e,"P6_NONPAID_DAILY_POLICY",{conditionalLaterPermitReview:{...f.daily.conditionalLaterPermitReview,standaloneNoT24ProtocolSha256:sha("other")}});
  if(which==="protocol")e=change(e,"P6_NONPAID_DAILY_POLICY",{conditionalLaterPermitReview:{...f.daily.conditionalLaterPermitReview,protocolSha256:sha("other")}});
  expect(()=>compileP6ConditionalSchedulePolicy(e)).toThrow(/EXISTING_POST_DERIVED_RIGHTS|PROSPECTIVE_CONDITIONAL_PRE_POLICY/);
 });
 it.each([{physicalGateOutApproved:true},{assessment:"REVISED_T_PLUS_2H"},{maximumApiUnitsPerRequest:4},{automaticPostParentApproved:true},{firstRunDayIndex:4},{prearmLeadSeconds:1200},{dispatchLeadSeconds:3600}])("does not accept a new scientific/budget scope %j",patch=>{
  const f=fixture();expect(()=>compileP6ConditionalSchedulePolicy(f.env,Buffer.from(JSON.stringify({...f.scope,...patch})))).toThrow("REVIEWED_SCOPE");
 });
 it("W069: same existing commitment admits only a prospective explicitly reviewed automatic tier",()=>{
  const f=fixture(),legacy=compileP6ConditionalSchedulePolicy(f.env);
  const old={...f.env,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:legacy.policyCommitmentSha256};
  expect(openP6AutomaticConditionalParentAuthority(old,Buffer.from(JSON.stringify(f.scope)))).toBeUndefined();
  const scope={firstEligibleRunDayIndex:20,effectiveUtc:"2035-12-01T00:00:00.000Z",validUntilUtc:"2035-12-10T00:00:00.000Z",
   approvedTiers:["WITNESSED_CONDITIONAL"],independentDispatchReviewSha256:sha("synthetic reviewed successor")};
  const reviewed=Buffer.from(JSON.stringify({...f.scope,automaticPostParentApproved:true,automaticPostParentScope:scope}));
  const c=compileP6ConditionalSchedulePolicy(f.env,reviewed),env={...old,P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:c.policyCommitmentSha256};
  expect(c.policySha256).not.toBe(legacy.policySha256);
  expect(()=>openP6AutomaticConditionalParentAuthority(old,reviewed)).toThrow("CONDITIONAL_AUTOMATIC_COMMITMENT");
  // A valid separately reviewed optional scope with a stale activation pin
  // cannot block native peers or authorize conditional peers.
  const isolated=readP6AutomaticConditionalParentDisposition(old,reviewed);
  expect(isolated).toEqual({authority:undefined,conditionalAutomaticScopeHold:true});
  expect(readP6AutomaticConditionalParentDisposition(env,reviewed).conditionalAutomaticScopeHold).toBe(false);
  expect(()=>readP6AutomaticConditionalParentDisposition({...env,V39_P5_RIGHTS_SHA256:sha("drift")},reviewed)).toThrow();
  const a=openP6AutomaticConditionalParentAuthority(env,reviewed),clock="2035-12-01T01:00:00.000Z";
  const route={lane:"POST",runDayIndex:20,shardIndex:1,notBeforeUtc:clock,hardLatestUtc:"2035-12-01T01:10:00.000Z",signedFrozenSha256:sha("exact route")};
  const packet={schema:"v39.phase5.github-future-post-reviewed-release.v1",conditionalPostSourceBinding:{}};
  expect(p6AutomaticConditionalParentAllows(a,"WITNESSED_CONDITIONAL",route,clock)).toBe(true);
  expect(p6AutomaticConditionalParentAllows({...a},"WITNESSED_CONDITIONAL",route,clock)).toBe(false);
  expect(p6AutomaticConditionalParentAllows(a,"STANDALONE_T6",route,clock)).toBe(false);
  expect(classifyP6StoredPostParentPacketTier(packet,a,{...route,runDayIndex:19},clock)).toBe("CONDITIONAL_MANUAL_ONLY");
  expect(classifyP6StoredPostParentPacketTier(packet,a,{...route,notBeforeUtc:"2035-11-30T23:59:00.000Z"},clock)).toBe("CONDITIONAL_MANUAL_ONLY");
  const r={...route,automaticParentTier:classifyP6StoredPostParentPacketTier(packet,a,route,clock)};
  expect(r.automaticParentTier).toBe("WITNESSED_CONDITIONAL");
  const native={...route,automaticParentTier:"NATIVE",shardIndex:2,signedFrozenSha256:sha("native peer")};
  const manual={...route,automaticParentTier:classifyP6StoredPostParentPacketTier(packet,isolated.authority,route,clock)};
  expect(manual.automaticParentTier).toBe("CONDITIONAL_MANUAL_ONLY");
  expect(chooseP6PostRoutes([native,manual],{total_count:0,workflow_runs:[]},clock,isolated.authority).pending).toEqual([native]);
  expect(chooseP6PostRoutes([r],{total_count:0,workflow_runs:[]},clock,a).pending).toEqual([r]);
  expect(()=>chooseP6PostRoutes([r],{total_count:0,workflow_runs:[]},clock)).toThrow("DRIFTED");
  expect(chooseP6PostRoutes([r],{total_count:1,workflow_runs:[{display_title:"P5 POST "+r.signedFrozenSha256,status:"completed"}]},clock,a).pending).toEqual([]);
  expect(()=>compileP6ConditionalSchedulePolicy(f.env,Buffer.from(JSON.stringify({...f.scope,automaticPostParentApproved:true,automaticPostParentScope:{...scope,approvedTiers:["STANDALONE_T6"]}})))).toThrow("STANDALONE_AUTOMATIC_SCOPE");
 });
 it("fixed-target wrapper preserves inactive native behavior and refuses arbitrary scripts/arguments",()=>{
  const e={fixture:"native no conditional policy"};expect(prepareP6ConditionalPostRuntime(e,["reviewer","start","reviewer"]).env).toBe(e);
  expect(prepareP6ConditionalPostRuntime(e,["child"]).target).toBe("scripts/v39_phase6_private_post_existing_v0083_child_v39.ts");
  expect(prepareP6ConditionalPostRuntime(e,["recovery","settle"]).target).toBe("scripts/v39_phase7_stored_post_recovery_github_v39.ts");
  for(const args of [[],["../other"],["reviewer","serve","reviewer"],["child","--bypass"],["publish","extra"],["commission","any"],["recovery","child"],["recovery","issue","extra"]])expect(()=>prepareP6ConditionalPostRuntime(e,args)).toThrow("WRAPPER_TARGET");
  const f=fixture(),c=compileP6ConditionalSchedulePolicy(f.env),active={...f.env,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:c.policyCommitmentSha256};
  expect(prepareP6ConditionalPostRuntime(active,["child"]).env.P6_CONDITIONAL_POST_POLICY_SHA256).toBe(c.policySha256);
  expect(()=>prepareP6ConditionalPostRuntime({...active,P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:sha("drift")},["publish"])).toThrow("EXACT_ACTIVATION");
 });
 it("shares physical request identity with the existing V0083 native one-GET key",()=>{
  const p={manifestSha256:sha("manifest"),reviewedProviderContractSha256:sha("contract"),airportIcao:"WSSS",plannedSourceFromUtc:"2035-11-25T11:00:00.000Z",plannedSourceToUtc:"2035-11-25T15:00:00.000Z",fromLocal:"2035-11-25T19:00",toLocal:"2035-11-25T23:00",airportIanaTimezone:"Asia/Singapore",postDispatchEarliestUtc:"2035-11-25T13:55:00.000Z",postDispatchHardLatestUtc:"2035-11-25T13:59:00.000Z"};
  const expected=sha(JSON.stringify({schema:"v39.phase6.native-post-physical-one-get-key.v1",manifestSha256:p.manifestSha256,providerContractSha256:p.reviewedProviderContractSha256,direction:"Departure",airportIcao:p.airportIcao,plannedSourceFromUtc:p.plannedSourceFromUtc,plannedSourceToUtc:p.plannedSourceToUtc,fromLocal:p.fromLocal,toLocal:p.toLocal,airportIanaTimezone:p.airportIanaTimezone,postDispatchEarliestUtc:p.postDispatchEarliestUtc,postDispatchHardLatestUtc:p.postDispatchHardLatestUtc}));
  expect(conditionalPhysicalPostRequestSha(p)).toBe(expected);expect(conditionalPhysicalPostRequestSha({...p,flightInstanceId:"different",runDayIndex:6,policySha256:sha("other")} as any)).toBe(expected);
 });
});

describe("actual-source cleanup acknowledgement",()=>{
 it.each(["success","lost-begin","lost-cleanup","lost-both"])("source clock %s uses one cleanup and discards an uncertain session",async mode=>{
  const queries:string[]=[],release=vi.fn(),pool={connect:async()=>({release,query:async(q:string)=>{queries.push(q);
   if(q.startsWith("BEGIN")&&["lost-begin","lost-both"].includes(mode))throw Error("synthetic BEGIN ACK lost");
   if(q==="ROLLBACK"&&["lost-cleanup","lost-both"].includes(mode))throw Error("synthetic ROLLBACK ACK lost");
   return {rows:q.startsWith("SELECT current_user")?[{actor:"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",db:"neondb",ro:"on",ver:160011,replica:false,at:new Date("2035-11-25T05:04:00.000Z")}]:[]};}})};
  if(mode==="success")expect(await readP7RestrictedSourceClock(pool)).toBe("2035-11-25T05:04:00.000Z");else await expect(readP7RestrictedSourceClock(pool)).rejects.toThrow();
  expect(queries.filter(q=>q==="ROLLBACK")).toHaveLength(1);expect(release).toHaveBeenCalledExactlyOnceWith(["lost-cleanup","lost-both"].includes(mode));
 });

 it.each(["prearm","settlement","at-target","too-early","hard-latest","backward","wall-time","runner-backward","runner-invalid","zero-wait","zero-wait-at-target","role-drift","invalid-clock","lost-begin","lost-rollback","sleep-error","invalid-scope"])("T211 bounded source clock %s retains one session and short independent transactions",async mode=>{
  const base=Date.parse("2035-11-25T13:55:00.000Z"),iso=(n:number)=>new Date(n).toISOString();
  const bounds:{targetUtc:string;hardLatestUtc?:string;maxAheadMs:number;maxElapsedMs:number}={targetUtc:iso(base+10000),
   maxAheadMs:600000,maxElapsedMs:660000,...(mode==="settlement"?{maxAheadMs:300000,maxElapsedMs:360000}:{hardLatestUtc:iso(base+15000)})};
  if(mode==="invalid-scope")bounds.targetUtc="bad";
  if(mode==="too-early"){bounds.targetUtc=iso(base+600001);bounds.hardLatestUtc=iso(base+700000);}
  if(mode==="wall-time")bounds.maxElapsedMs=1;
  if(mode==="zero-wait"||mode==="zero-wait-at-target")bounds.maxElapsedMs=0;
  let connects=0,poll=0,wall=0,txn=false,rollbacks=0;
  const sleeps:number[]=[];
  const queries:string[]=[],release=vi.fn(),pool={connect:async()=>{connects++;return {release,query:async(q:string)=>{
   queries.push(q);
   if(q.startsWith("BEGIN")){expect(txn).toBe(false);txn=true;if(mode==="lost-begin"&&poll===1)throw Error("LOST_BEGIN");return {rows:[]};}
   if(q==="ROLLBACK"){rollbacks++;expect(txn).toBe(true);txn=false;if(mode==="lost-rollback"&&poll===2)throw Error("LOST_ROLLBACK");return {rows:[]};}
   expect(txn).toBe(true);
   if(q.startsWith("SET LOCAL"))return {rows:[]};
   expect(q).toMatch(/^SELECT current_user/);
   const n=mode==="at-target"||mode==="zero-wait-at-target"?base+10000:mode==="hard-latest"?base+15000:mode==="backward"&&poll===1?base-1:base+5000*poll;poll++;
   return {rows:[{actor:mode==="role-drift"&&poll===2?"wrong":"phase5_fids_source_prod_20261107",login:"phase5_p5_source_login_20261108",db:"neondb",ro:"on",ver:160011,replica:false,at:new Date(mode==="invalid-clock"?NaN:n)}]};
  }}}};
  const operation=waitP7RestrictedSourceClockUntil(pool,bounds,()=>{throw Error("BOUND")},{now:()=>mode==="runner-backward"&&poll>=2?-1:mode==="runner-invalid"&&poll>=2?NaN:wall,sleep:async ms=>{
   expect(txn).toBe(false);expect(ms).toBeGreaterThan(0);expect(ms).toBeLessThanOrEqual(5000);
   sleeps.push(ms);
   if(mode==="sleep-error")throw Error("SLEEP");wall+=ms;
  }});
  const errors:Record<string,string>={"too-early":"BOUND","hard-latest":"BOUND","backward":"BOUND","wall-time":"BOUND","runner-backward":"BOUND","runner-invalid":"BOUND","zero-wait":"BOUND","role-drift":"RESTRICTED_REAL_CLOCK","invalid-clock":"RESTRICTED_REAL_CLOCK","lost-begin":"LOST_BEGIN","lost-rollback":"CLEANUP_UNACKNOWLEDGED","sleep-error":"SLEEP","invalid-scope":"BOUND"};
  if(errors[mode])await expect(operation).rejects.toThrow(errors[mode]);else await expect(operation).resolves.toBe(iso(base+10000));
  expect(connects).toBe(mode==="invalid-scope"?0:1);
  if(mode==="invalid-scope")expect(release).not.toHaveBeenCalled();else expect(release).toHaveBeenCalledExactlyOnceWith(mode==="lost-rollback");
  expect(txn).toBe(false);expect(rollbacks).toBe(queries.filter(q=>q.startsWith("BEGIN")).length);
  if(["prearm","settlement"].includes(mode)){expect(poll).toBe(3);expect(queries).toHaveLength(12);}
  if(mode==="wall-time")expect(sleeps).toEqual([1]);
  if(mode==="zero-wait"||mode==="zero-wait-at-target")expect(sleeps).toEqual([]);
  if(mode==="runner-backward"||mode==="runner-invalid"){expect(poll).toBe(2);expect(sleeps).toEqual([5000]);}
 });
 it("prospective PRE source review never returns a brand after lost BEGIN plus rollback acknowledgement",async()=>{
  const q:string[]=[],release=vi.fn(),pool={connect:async()=>({release,query:async(s:string)=>{q.push(s);throw Error("synthetic transaction acknowledgement lost")}})};
  await expect(readP5SignedConditionalServiceReview(pool,{expectedServiceWindowStartUtc:"2035-11-25T11:00:00.000Z",expectedServiceWindowEndUtc:"2035-11-25T15:00:00.000Z"} as any)).rejects.toThrow("TRANSACTION_CLEANUP_UNACKNOWLEDGED");
  expect(q.filter(s=>s==="ROLLBACK")).toHaveLength(1);expect(release).toHaveBeenCalledExactlyOnceWith(true);
 });
});

function ipcEnv(root:string):NodeJS.ProcessEnv{return {RUNNER_TEMP:realpathSync(root),GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:"a".repeat(40),V39_P5_POST_APPROVED_CODE_SHA:"a".repeat(40),GITHUB_RUN_ID:"1234567890",GITHUB_WORKFLOW_REF:"HKcode22/ReplitTranvr/.github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml@refs/heads/main",V39_P5_MANIFEST_SHA256:sha("manifest"),V39_P5_RIGHTS_SHA256:sha("rights"),P6_PRIVATE_POST_PACKET_SHA:sha("packet"),P6_PRIVATE_POST_DAY:"5",ADB_AUTO_COLLECT:"0",P6_PHASE7_POST_RECOVERY_APPROVED:"1",P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1"};}
const committed=(e:NodeJS.ProcessEnv)=>({packet:{manifestSha256:e.V39_P5_MANIFEST_SHA256,reviewedSourceRightsSha256:e.V39_P5_RIGHTS_SHA256,runDayIndex:5,githubRunId:e.GITHUB_RUN_ID},populationQueryId:"123e4567-e89b-42d3-a456-426614174013",reservationSha256:sha("reservation"),responseSha256:sha("original"),normalizedMembers:1}) as any;
describe("existing conditional POST IPC branch",()=>{
 it("routes exact original PRE bytes and committed scope only to the independent reviewer",async()=>{
  const root=mkdtempSync(join(tmpdir(),"p6cp-"));try{const e=ipcEnv(root),paths=postSocketPaths(e,true),calls:any[]=[],wire={private:"synthetic opaque signature envelope"};
   const call=vi.fn(async(...x:any[])=>{calls.push(x);return x[2]==="conditional"?wire:null});const t=openP7LocalConditionalPostTransport(e,call);
   await t.preflight();const bytes=Buffer.from("x".repeat(400)),c=committed(e);expect(await t.issue(c,bytes)).toBe(wire);
   expect(calls[0]).toEqual([paths.paths.reviewer,paths.scope,"ready"]);expect(calls[1]).toEqual([paths.paths.reviewer,paths.scope,"conditional",{committed:c,prePacketBase64:bytes.toString("base64")},120000]);
   await expect(t.issue({...c,packet:{...c.packet,githubRunId:"9876543210"}},bytes)).rejects.toThrow("COMMITTED_SCOPE");expect(call).toHaveBeenCalledTimes(2);
   expect(()=>openP7LocalConditionalPostTransport({...e,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"0"},call)).toThrow("CONDITIONAL_UNCOMMISSIONED");
  }finally{rmSync(root,{recursive:true,force:true})}
 });
 it("requires the commissioned separate consumer interface and prevents native fallback",()=>{
  const pin=sha("conditional policy"),c={outcomeTier:"CONDITIONAL_QUERY_FILTERED_SERVICE" as const,policySha256:pin,preflight:vi.fn(),readActualPre:vi.fn(),waitForDispatch:vi.fn(),preserveConditionalCommitted:vi.fn()};
  expect(requirePhase7PostConsumer({P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_SHA256:pin},c)).toBe(c);
  for(const e of [{},{P6_PHASE7_POST_PRESERVATION_POLICY_SHA256:pin},{P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_SHA256:sha("other")}])expect(()=>requirePhase7PostConsumer(e,c)).toThrow();
  expect(()=>requirePhase7PostConsumer({P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_SHA256:pin},{...c,waitForDispatch:undefined} as any)).toThrow();
 });
 it("the existing recovery branch admits only the original already committed run with no paid credentials",()=>{
  const e={P6_PHASE7_POST_RECOVERY_CONFIRM:"RECOVER_EXACT_COMMITTED_POST_NO_PROVIDER",V39_PHASE6_PROCESS_ARMED:"0",P6_PHASE7_ORIGINAL_POST_RUN_ID:"1234567890",GITHUB_RUN_ID:"1234567891"},scope={packet:{githubRunId:"1234567890"}} as any;
  expect(()=>assertP6ConditionalCommittedRecoveryScope(e,scope)).not.toThrow();
  for(const patch of [{P6_PHASE7_POST_RECOVERY_CONFIRM:""},{V39_PHASE6_PROCESS_ARMED:"1"},{GITHUB_RUN_ID:"1234567890"},{P6_PHASE7_ORIGINAL_POST_RUN_ID:"9999999999"},{AERODATABOX_API_KEY:"synthetic-forbidden"},{RAPIDAPI_KEY:"synthetic-forbidden"},{P5_V39_OTHER_REST_RESERVE_DATABASE_URL:"synthetic-forbidden"},{P5_V39_OTHER_REST_REVIEW_DATABASE_URL:"synthetic-forbidden"}])expect(()=>assertP6ConditionalCommittedRecoveryScope({...e,...patch},scope)).toThrow("RECOVERY_NO_PAID_SCOPE");
 });
 it("validates bounded conditional frame before opening any socket",async()=>{
  const root=mkdtempSync(join(tmpdir(),"p6cp-"));try{const e=ipcEnv(root),{scope}=postSocketPaths(e,true),c=committed(e);
   for(const b of [{committed:c,prePacketBase64:"short"},{committed:c,prePacketBase64:"x".repeat(94001)},{committed:c,prePacketBase64:Buffer.alloc(400).toString("base64"),extra:true}])await expect(callP7PostRole("/never-opened",scope,"conditional",b)).rejects.toThrow("CONDITIONAL_ORIGINAL_PRE_BYTES");
  }finally{rmSync(root,{recursive:true,force:true})}
 });
 it("rejects a symlinked runner temp alias while accepting canonical temp paths",()=>{
  const root=mkdtempSync(join(tmpdir(),"p6cp-")),alias=join(root,"runner-alias");symlinkSync(root,alias);
  try{expect(()=>postSocketPaths({...ipcEnv(root),RUNNER_TEMP:alias},true)).toThrow("RUNNER_DIRECTORY");}
  finally{rmSync(root,{recursive:true,force:true})}
 });
 it("actual Unix IPC executes one conditional request and refuses replay without another handler call",async()=>{
  const root=mkdtempSync(join(tmpdir(),"p6cp-"));let s:Awaited<ReturnType<typeof listenP7PostRole>>|undefined;
  try{const e=ipcEnv(root),{scope,paths}=postSocketPaths(e,true),handler=vi.fn(async(q:any)=>({synthetic:true,scopeSha256:hash(q.body.committed),preBytesSha256:sha(Buffer.from(q.body.prePacketBase64,"base64"))}));
   s=await listenP7PostRole(paths.reviewer,scope,"reviewer",handler,20*60000);const t=openP7LocalConditionalPostTransport(e),bytes=Buffer.alloc(400,97),c=committed(e);
   await t.preflight();expect(await t.issue(c,bytes)).toEqual({synthetic:true,scopeSha256:hash(c),preBytesSha256:sha(bytes)});
   await expect(t.issue(c,bytes)).rejects.toThrow("REMOTE_HOLD_NO_REPLAY");expect(handler).toHaveBeenCalledTimes(1);
  }finally{await s?.close();rmSync(root,{recursive:true,force:true})}
 });
 it("routes a standalone receipt request through the existing reviewer socket with the exact committed POST scope",async()=>{
  const root=mkdtempSync(join(tmpdir(),"p6cp-"));let s:Awaited<ReturnType<typeof listenP7PostRole>>|undefined;
  try{const e=ipcEnv(root),{scope,paths}=postSocketPaths(e,true),handler=vi.fn(async(q:any)=>({standalone:true,scopeSha256:hash(q.body.committed)}));
   s=await listenP7PostRole(paths.reviewer,scope,"reviewer",handler,20*60000);const t=openP7LocalConditionalPostTransport(e),c=committed(e);
   await t.preflight();expect(await t.issueStandalone(c)).toEqual({standalone:true,scopeSha256:hash(c)});
   expect(handler).toHaveBeenCalledTimes(1);expect(handler.mock.calls[0][0]).toMatchObject({op:"standalone",body:{committed:c}});
   expect(handler.mock.calls[0][0].body).toEqual({committed:c});
   await expect(t.issueStandalone({...c,packet:{...c.packet,githubRunId:"9876543210"}})).rejects.toThrow("COMMITTED_SCOPE");expect(handler).toHaveBeenCalledTimes(1);
  }finally{await s?.close();rmSync(root,{recursive:true,force:true})}
 });
});

describe("authenticated zero-eligible publication",()=>{
 function f(){publication.active=true;publication.clock=null;publication.native.mockReset().mockReturnValue({reviewedFrameSha256:sha("frame"),maximumPopulationStalenessSeconds:3600,reviewedProviderContractSha256:sha("contract"),maximumPrivateRetentionHours:48});
  const now="2035-11-25T05:07:00.000Z",indexSha=sha("current signed day"),query=sha("original T6 query");
  publication.page={status:"ACTUAL_CONDITIONAL_T6_POST_PRE_CANDIDATE_PAGE_NO_GO",remainingAfterPageCount:0,eligibleCount:0,totalCandidateCount:0,pageCandidateCount:0,privateCandidates:[],privateDecisions:[],privateIndexSha256:indexSha,privateDayIndexRetentionNotAfterUtc:"2035-11-25T23:00:00.000Z",privateDayIndexValidUntilUtc:"2035-11-25T23:00:00.000Z",privateDayIndexExistingHardLatestUtc:"2035-11-25T05:00:00.000Z",observedDbClockUtc:"2035-11-25T05:06:00.000Z",privateSourceScope:{horizon:"T-6h",expectedServiceWindowEndUtc:"2035-11-25T11:00:00.000Z"}};
  publication.current={index:{redactedSummary:{indexSha256:indexSha,observedDbClockUtc:now},privateParsedIndex:{revision:9}}};publication.read.mockReset().mockResolvedValue(publication.current);
  const reader={query:vi.fn().mockResolvedValue({rowCount:0,rows:[]})},publisher={query:vi.fn()},resources={compiled:{witnessedT24CustodyApproved:true,policy:{firstRunDayIndex:5,lastRunDayIndex:31,pairPolicy:{expiresUtc:"2035-11-25T23:00:00.000Z"},requestPolicy:{prearmLeadSeconds:900,dispatchLeadSeconds:300,dispatchWindowSeconds:240}},policyCommitmentSha256:sha("commitment"),dailyPolicy:{conditionalPreFeatureReview:{protocolSha256:sha("protocol"),externalContentUseReviewSha256:sha("review")}}},preflight:vi.fn().mockResolvedValue("2035-11-25T05:06:30.000Z"),preflightStandalone:vi.fn().mockResolvedValue("2035-11-25T05:06:30.000Z")};
  return {input:{resources,readerClient:reader,publisherClient:publisher,trust:{},authority:{},runDayIndex:5,sourceQuerySha256:query,githubRunId:"1234567890"} as any,reader,publisher,resources};
 }
 it("returns actual empty eligible set only after complete fresh same-index readback and performs zero writes",async()=>{const x=f();try{
  const optional=vi.fn(()=>{throw Error("UNUSED_STANDALONE_REVIEW")});x.input.readStandaloneReview=optional;
  const r=await publishP6OneConditionalPost(x.input);expect(optional).not.toHaveBeenCalled();expect(r).toMatchObject({status:"CONDITIONAL_POST_PUBLICATION_CENSORED_NO_ELIGIBLE_GROUP",indexRevision:9,signedCandidateCount:0,actualEligibleCount:0,postPacketsIssued:0,providerCalls:0,paidReservations:0,phase6PaidGo:false});
  expect(r).not.toHaveProperty("postPacketSha256");expect(x.resources.preflight).not.toHaveBeenCalled();expect(x.resources.preflightStandalone).toHaveBeenCalledTimes(1);expect(publication.read).toHaveBeenCalledTimes(1);expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false}});
 function planningDecision(p:{flightInstanceId:string;expectedSelectedTNativeUtc:string;expectedPacketSha256:string},expires="2035-11-25T23:00:00.000Z"){
  return {flightInstanceId:p.flightInstanceId,status:"ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW",expectedSignedPacketSha256:p.expectedPacketSha256,
   selectedScheduledDepartureUtc:p.expectedSelectedTNativeUtc,assessmentWatermarkUtc:new Date(Date.parse(p.expectedSelectedTNativeUtc)+7200000).toISOString(),sourceExpiresAtUtc:expires};
 }
 function mixed(x:ReturnType<typeof f>){
  const standalone={flightInstanceId:"leg:g5a:"+sha("standalone"),expectedSelectedTNativeUtc:"2035-11-25T12:00:00.000Z",expectedPacketSha256:sha("standalone PRE")};
  const witnessed={flightInstanceId:"leg:g5a:"+sha("witnessed"),expectedSelectedTNativeUtc:"2035-11-25T12:30:00.000Z",expectedPacketSha256:sha("witnessed PRE"),expectedT24ReceiptSha256:sha("T24 witness")};
  const candidates=[standalone,witnessed];
  Object.assign(publication.page,{eligibleCount:2,totalCandidateCount:2,pageCandidateCount:2,privateCandidates:candidates,privateSourceQueryRetentionNotAfterUtc:"2035-11-25T23:00:00.000Z",privateDecisions:candidates.map(p=>planningDecision(p))});
  // Stop at the retained packet read after actual task selection and signed
  // registry lookup. Both tiers are independently present in this registry.
  const registry=Buffer.from(JSON.stringify({entries:[
   {expectedQueryDigestSha256:x.input.sourceQuerySha256,expectedHorizon:"T-6h",expectedPacketSha256:standalone.expectedPacketSha256,filePath:"standalone.json"},
   {expectedQueryDigestSha256:x.input.sourceQuerySha256,expectedHorizon:"T-6h",expectedPacketSha256:witnessed.expectedPacketSha256,filePath:"witnessed.json"}]}));
  publication.current.index.privateParsedIndex.entries=[{lane:"LATER_PRE",runDayIndex:5,filePath:"registry.json",fileSha256:sha(registry)}];
  publication.current.index.getFrozen=vi.fn(()=>registry);
  x.reader.query.mockImplementation(async(sql:string)=>{
   if(sql.startsWith("BEGIN"))throw Error("SYNTHETIC_RETAINED_READ_BOUNDARY");
   return {rowCount:0,rows:[]};
  });
  return {standalone,witnessed};
 }
 it("T224 selects the witnessed peer even when an earlier retained standalone PRE is eligible",async()=>{const x=f();try{
  mixed(x);const optional=vi.fn(()=>{throw Error("UNUSED_STANDALONE_REVIEW")});x.input.readStandaloneReview=optional;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("SYNTHETIC_RETAINED_READ_BOUNDARY");expect(optional).not.toHaveBeenCalled();
  expect(publication.current.index.getFrozen).toHaveBeenCalledTimes(1);
  expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false}});
 it("F042: an earlier still-retained witnessed peer cannot block a later prospective witnessed service",async()=>{const x=f();try{
  const {standalone,witnessed}=mixed(x);
  // Make both peers witnessed. Earlier W=14:00, prearm=13:45,
  // publication needs >120s lead; at 13:43 it is already impossible.
  (standalone as any).expectedT24ReceiptSha256=sha("earlier witness");
  publication.page.observedDbClockUtc="2035-11-25T13:43:00.000Z";
  publication.current.index.redactedSummary.observedDbClockUtc="2035-11-25T13:43:01.000Z";
  x.reader.query.mockImplementation(async(sql:string,args?:string[])=>{
   if(sql.startsWith("WITH read_clock AS MATERIALIZED")){expect(args).toEqual(["witnessed.json"]);throw Error("SYNTHETIC_LATER_PROSPECTIVE_PEER");}
   return {rowCount:0,rows:[]};
  });
  publication.clock="2035-11-25T13:43:01.000Z";
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("SYNTHETIC_LATER_PROSPECTIVE_PEER");
  expect(x.resources.preflight).toHaveBeenCalledTimes(1);expect(x.publisher.query).not.toHaveBeenCalled();
  x.input.prePacketSha256=standalone.expectedPacketSha256;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
  expect(x.resources.preflight).toHaveBeenCalledTimes(1);expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false;publication.clock=null}});
 it("F042: fixed source expiry and review clocks must support W plus the original margin; invalid lineage is not ordinary missingness",async()=>{const x=f();try{
  const {standalone,witnessed}=mixed(x);
  publication.page.privateDecisions=[planningDecision(standalone,"2035-11-25T14:02:00.000Z"),planningDecision(witnessed,"2035-11-25T14:32:00.000Z")];
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
  expect(x.resources.preflight).not.toHaveBeenCalled();expect(publication.read).not.toHaveBeenCalled();
  publication.page.privateDecisions=[planningDecision(standalone),{...planningDecision(witnessed),expectedSignedPacketSha256:sha("wrong task")}];
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("PROSPECTIVE_CANDIDATE_CLOCK_OR_TASK_DRIFT");
  expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false}});
 it.each(["privateDayIndexRetentionNotAfterUtc","privateDayIndexValidUntilUtc"])("F042: signed day bound %s excludes an impossible preferred witnessed peer, not its earlier standalone peer",async field=>{const x=f();try{
  const {standalone,witnessed}=mixed(x);
  // Earlier W=14:00 is still possible; later W=14:30 plus the
  // exclusive 120s margin is not. This is a read-only selection screen.
  publication.page[field]="2035-11-25T14:32:00.000Z";
  const review=vi.fn(()=>undefined);x.input.readStandaloneReview=review;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("STANDALONE_T6_SIGNED_PRE_REVIEW_REQUIRED");
  expect(review).toHaveBeenCalledWith([standalone.expectedPacketSha256]);
  expect(x.resources.preflight).not.toHaveBeenCalled();expect(x.publisher.query).not.toHaveBeenCalled();
  x.input.prePacketSha256=witnessed.expectedPacketSha256;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
  expect(review).toHaveBeenCalledTimes(1);expect(x.publisher.query).not.toHaveBeenCalled();
  publication.page[field]="2035-11-25T14:02:00.000Z";delete x.input.prePacketSha256;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
  expect(review).toHaveBeenCalledTimes(1);expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false}});
 it("F042: a preferred witnessed candidate cannot shorten custody of already signed peer routes",async()=>{const x=f();try{
  const {standalone,witnessed}=mixed(x);
  publication.page.privateDayIndexExistingHardLatestUtc="2035-11-25T16:00:00.000Z";
  publication.page.privateDecisions=[planningDecision(standalone,"2035-11-25T16:00:00.000Z"),planningDecision(witnessed,"2035-11-25T15:59:59.999Z")];
  const review=vi.fn(()=>undefined);x.input.readStandaloneReview=review;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("STANDALONE_T6_SIGNED_PRE_REVIEW_REQUIRED");
  expect(review).toHaveBeenCalledWith([standalone.expectedPacketSha256]);expect(x.resources.preflight).not.toHaveBeenCalled();
  x.input.prePacketSha256=witnessed.expectedPacketSha256;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
  expect(x.publisher.query).not.toHaveBeenCalled();expect(review).toHaveBeenCalledTimes(1);
 }finally{publication.active=false}});
 it.each(["short lifetime","expired"])("F042: exact PRE %s excludes an impossible witnessed anchor without blocking a viable peer",async mode=>{const x=f();try{
  const {standalone,witnessed}=mixed(x);
  (standalone as any).expectedT24ReceiptSha256=sha("earlier witness");
  publication.clock="2035-11-25T05:07:00.000Z";
  const firstExpiry=new Date(mode==="expired"?"2035-11-25T05:07:00.000Z":"2035-11-25T14:02:00.000Z");
  x.input.trust={reviewedCodeSha:"a".repeat(40),manifestSha256:sha("manifest"),rightsSha256:sha("rights")};
  const firstRow={kind:"LATER_PRE_PACKET",run_day_index:5,content_sha256:standalone.expectedPacketSha256,
   reviewed_code_sha:x.input.trust.reviewedCodeSha,manifest_sha256:x.input.trust.manifestSha256,rights_sha256:x.input.trust.rightsSha256,
   payload_bytes:mode==="expired"?null:Buffer.from("standalone PRE"),retention_not_after_utc:firstExpiry,committed_at_utc:new Date("2035-11-25T05:05:00.000Z"),
   packet_read_at:new Date(publication.clock!),payload_read_allowed:mode!=="expired"};
  const readPaths:string[]=[];
  x.reader.query.mockImplementation(async(sql:string,args?:string[])=>{
   if(sql.startsWith("WITH read_clock AS MATERIALIZED")){
    expect(sql).toContain("CASE WHEN p.retention_not_after_utc>read_clock.at THEN p.payload_bytes ELSE NULL END");
    readPaths.push(args![0]);
    if(args![0]==="witnessed.json")throw Error("SYNTHETIC_VIABLE_EXACT_PACKET_PEER");
    // PostgreSQL returns fresh payload bytes on each independent SELECT.
    // A previous rejected read may have cleared its own returned buffer.
    return {rowCount:1,rows:[{...firstRow,payload_bytes:firstRow.payload_bytes===null?null:Buffer.from(firstRow.payload_bytes)}]};
   }
   return {rowCount:0,rows:[]};
  });
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("SYNTHETIC_VIABLE_EXACT_PACKET_PEER");
  expect(readPaths).toEqual(["standalone.json","witnessed.json"]);expect(publication.read).toHaveBeenCalledTimes(1);
  expect(publication.current.index.getFrozen).toHaveBeenCalledTimes(1);
  expect(x.publisher.query).not.toHaveBeenCalled();
  expect(x.reader.query.mock.calls.filter(([sql])=>sql==="ROLLBACK")).toHaveLength(2);
  x.input.prePacketSha256=standalone.expectedPacketSha256;readPaths.length=0;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
  expect(readPaths).toEqual(["standalone.json"]);expect(x.publisher.query).not.toHaveBeenCalled();
  delete x.input.prePacketSha256;readPaths.length=0;
  firstRow.content_sha256=sha("wrong custody");
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("ACTUAL_RETAINED_PRE_PACKET");
  expect(readPaths).toEqual(["standalone.json"]);expect(x.publisher.query).not.toHaveBeenCalled();
  // A later candidate with ambiguous signed membership remains a HOLD,
  // even after the earlier candidate is positively excluded.
  firstRow.content_sha256=standalone.expectedPacketSha256;readPaths.length=0;
  const index=publication.current.index,original=index.getFrozen.mock.results[0].value as Buffer;
  const parsed=JSON.parse(original.toString("utf8"));
  const duplicate=Buffer.from(JSON.stringify({entries:[...parsed.entries,parsed.entries[1]]}));
  index.getFrozen.mockReset().mockReturnValue(duplicate);
  index.privateParsedIndex.entries[0].fileSha256=sha(duplicate);
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("EXACT_SIGNED_PRE_ENTRY");
  expect(readPaths).toEqual(["standalone.json"]);expect(index.getFrozen).toHaveBeenCalledTimes(1);
  expect(x.publisher.query).not.toHaveBeenCalled();
  // Authenticate every LATER_PRE registry, including an unrelated one.
  readPaths.length=0;index.getFrozen.mockReset().mockReturnValueOnce(duplicate).mockReturnValueOnce(Buffer.from("tampered"));
  index.privateParsedIndex.entries.push({lane:"LATER_PRE",runDayIndex:5,filePath:"other-registry.json",fileSha256:sha("expected unrelated registry")});
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("SIGNED_PRE_REGISTRY_BYTES");
  expect(readPaths).toEqual([]);expect(index.getFrozen).toHaveBeenCalledTimes(2);
  expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false;publication.clock=null}});
 it.each(["later viable peer","regressed second clock"])("F042/F033 W068/H068 W076/H076: re-screens peers at completed exact read clock (%s)",async mode=>{const x=f();try{
  const {standalone,witnessed}=mixed(x);
  (standalone as any).expectedT24ReceiptSha256=sha("first witness");
  const elapsed={flightInstanceId:"leg:g5a:"+sha("elapsed peer"),expectedPacketSha256:sha("elapsed peer PRE"),expectedSelectedTNativeUtc:"2035-11-25T12:00:00.500Z",expectedT24ReceiptSha256:sha("elapsed witness")};
  const candidates=[standalone,elapsed,witnessed],paths=["standalone.json","elapsed.json","witnessed.json"];
  Object.assign(publication.page,{eligibleCount:3,totalCandidateCount:3,pageCandidateCount:3,privateCandidates:candidates,privateDecisions:candidates.map(p=>planningDecision(p)),observedDbClockUtc:"2035-11-25T13:42:59.000Z"});
  publication.current.index.redactedSummary.observedDbClockUtc="2035-11-25T13:42:59.000Z";
  const registry=Buffer.from(JSON.stringify({entries:candidates.map((p,i)=>({expectedQueryDigestSha256:x.input.sourceQuerySha256,expectedHorizon:"T-6h",expectedPacketSha256:p.expectedPacketSha256,filePath:paths[i]}))}));
  publication.current.index.privateParsedIndex.entries[0].fileSha256=sha(registry);
  publication.current.index.getFrozen=vi.fn(()=>registry);
  x.input.trust={reviewedCodeSha:"a".repeat(40),manifestSha256:sha("manifest"),rightsSha256:sha("rights")};
  const readAt="2035-11-25T13:43:01.000Z";publication.clock=readAt;
  const reads:string[]=[],first=Buffer.from("standalone PRE");
  x.reader.query.mockImplementation(async(sql:string,args?:string[])=>{
   if(sql.startsWith("WITH read_clock AS MATERIALIZED")){
    reads.push(args![0]);
    if(args![0]==="elapsed.json")throw Error("ELAPSED_PEER_MUST_NOT_BE_READ");
    if(args![0]==="witnessed.json"&&mode==="later viable peer")throw Error("SYNTHETIC_LATER_LIVE_PEER");
    const isFirst=args![0]==="standalone.json",clock=isFirst?readAt:"2035-11-25T13:43:00.000Z";
    if(!isFirst)publication.clock=clock;
    return {rowCount:1,rows:[{kind:"LATER_PRE_PACKET",run_day_index:5,content_sha256:isFirst?standalone.expectedPacketSha256:witnessed.expectedPacketSha256,
     reviewed_code_sha:x.input.trust.reviewedCodeSha,manifest_sha256:x.input.trust.manifestSha256,rights_sha256:x.input.trust.rightsSha256,
     payload_bytes:isFirst?first:Buffer.from("witnessed PRE"),retention_not_after_utc:new Date("2035-11-25T23:00:00.000Z"),
     committed_at_utc:new Date("2035-11-25T05:05:00.000Z"),packet_read_at:new Date(clock),payload_read_allowed:true}]};
   }
   return {rowCount:0,rows:[]};
  });
  // A regression across the packet read itself must remain a hard HOLD.
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow(mode==="later viable peer"?"SYNTHETIC_LATER_LIVE_PEER":"ACTUAL_RETAINED_PRE_PACKET");
  expect(reads).toEqual(["standalone.json","witnessed.json"]);expect(first.every(b=>b===0)).toBe(true);
  expect(x.resources.preflight).toHaveBeenCalledTimes(2);expect(x.publisher.query).not.toHaveBeenCalled();
  if(mode==="later viable peer"){
   reads.length=0;publication.clock=readAt;x.input.prePacketSha256=standalone.expectedPacketSha256;
   // The previous buffer was intentionally cleared; return fresh exact bytes.
   first.write("standalone PRE");
   await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW");
   expect(reads).toEqual(["standalone.json"]);expect(x.publisher.query).not.toHaveBeenCalled();
  }
 }finally{publication.active=false;publication.clock=null}});
 it("F042: conditional planning refuses absent authenticated existing-route maximum",async()=>{const x=f();try{
  mixed(x);delete publication.page.privateDayIndexExistingHardLatestUtc;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow();
  expect(x.resources.preflight).not.toHaveBeenCalled();expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false}});
 it("F042: missing authenticated day bound is a HOLD, not a permissive fallback",async()=>{const x=f();try{
  mixed(x);delete publication.page.privateDayIndexValidUntilUtc;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow();
  expect(x.resources.preflight).not.toHaveBeenCalled();expect(publication.read).not.toHaveBeenCalled();expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false}});
 it("T224/F048 packet snapshot returns exact bytes only after acknowledged cleanup",async()=>{
  const calls:string[]=[],payload=Buffer.from("synthetic retained PRE bytes"),client={query:async(sql:string)=>{calls.push(sql);return {rows:[]};}};
  const value=await withP6DayEpochReadSnapshot(client,"packet",async()=>payload,(s:string)=>{throw Error(s);});
  expect(value).toBe(payload);expect(calls).toEqual(["BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY","SET LOCAL statement_timeout='12000ms'","ROLLBACK"]);
 });
 it("T224/F048 retained PRE read quarantines unknown rollback without repeating cleanup",async()=>{const x=f();try{
  mixed(x);
  x.reader.query.mockImplementation(async(sql:string)=>{
   if(sql.startsWith("BEGIN"))throw Error("SYNTHETIC_RETAINED_READ_BOUNDARY");
   if(sql==="ROLLBACK")throw Error("synthetic lost cleanup acknowledgement");
   return {rowCount:0,rows:[]};
  });
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("ROLLBACK_UNACKNOWLEDGED");
  expect(x.reader.query.mock.calls.filter(([sql])=>sql==="ROLLBACK")).toHaveLength(1);
  const begins=x.reader.query.mock.calls.filter(([sql])=>String(sql).startsWith("BEGIN")).length;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("READ_SESSION_UNUSABLE_AFTER_ROLLBACK");
  expect(x.reader.query.mock.calls.filter(([sql])=>String(sql).startsWith("BEGIN"))).toHaveLength(begins);
  expect(x.reader.query.mock.calls.filter(([sql])=>sql==="ROLLBACK")).toHaveLength(1);
  expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false}});
 it("T224/F048 retained PRE read preserves timeout and acknowledges cleanup after setup failure",async()=>{const x=f();try{
  mixed(x);
  x.reader.query.mockImplementation(async(sql:string)=>{
   if(sql.startsWith("SET LOCAL"))throw Error("synthetic setup acknowledgement lost");
   return {rowCount:0,rows:[]};
  });
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("synthetic setup acknowledgement lost");
  expect(x.reader.query.mock.calls.filter(([sql])=>String(sql).startsWith("SET LOCAL")).map(([sql])=>sql)).toEqual(["SET LOCAL statement_timeout='12000ms'"]);
  expect(x.reader.query.mock.calls.filter(([sql])=>sql==="ROLLBACK")).toHaveLength(1);
  expect(x.reader.query.mock.calls.some(([sql])=>String(sql).includes("WITH read_clock AS MATERIALIZED"))).toBe(false);
  expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false}});
 function signedStandalone(x:ReturnType<typeof f>){
  const f=phase6StandaloneT6PostFixture(),o=f.preReview.privatePreReceipt.observation,now="2035-11-25T05:55:00.000Z";
  x.input.runDayIndex=o.runDayIndex;x.input.sourceQuerySha256=f.sourceScope.queryDigestSha256;
  Object.assign(x.resources.compiled.policy,{firstRunDayIndex:f.p.firstRunDayIndex,lastRunDayIndex:f.p.lastRunDayIndex,reviewedCodeSha:f.p.reviewedCodeSha});
  Object.assign(x.resources.compiled,{witnessedT24CustodyApproved:false,prePolicy:{contract:f.contract,profile:f.profile}});
  Object.assign(x.resources.compiled.dailyPolicy,{conditionalLaterPermitReview:{standaloneNoT24ProtocolSha256:f.p.standaloneNoT24ProtocolSha256}});
  x.resources.preflightStandalone.mockResolvedValue(now);publication.clock=now;
  const peer={flightInstanceId:"leg:g5a:"+sha("earlier unreviewed standalone"),expectedPacketSha256:sha("earlier unreviewed task"),expectedSelectedTNativeUtc:"2035-11-25T11:45:00.000Z"};
  const reviewed={flightInstanceId:o.serviceKey,expectedPacketSha256:f.stage14TaskPacketSha256,expectedSelectedTNativeUtc:o.firstScheduledDepartureUtc};
  const witnessed={flightInstanceId:"leg:g5a:"+sha("witnessed"),expectedPacketSha256:sha("witnessed task"),expectedSelectedTNativeUtc:"2035-11-25T12:30:00.000Z",expectedT24ReceiptSha256:sha("witness")};
  const candidates=[peer,reviewed,witnessed];
  Object.assign(publication.page,{eligibleCount:3,totalCandidateCount:3,pageCandidateCount:3,privateCandidates:candidates,privateSourceQueryRetentionNotAfterUtc:"2035-11-25T23:00:00.000Z",privateDecisions:candidates.map(p=>planningDecision(p))});
  const registry=Buffer.from(JSON.stringify({entries:candidates.map((v,i)=>({expectedQueryDigestSha256:x.input.sourceQuerySha256,expectedHorizon:"T-6h",expectedPacketSha256:v.expectedPacketSha256,filePath:["peer.json","reviewed.json","witnessed.json"][i]}))}));
  publication.current.index.privateParsedIndex.entries=[{lane:"LATER_PRE",runDayIndex:o.runDayIndex,filePath:"registry.json",fileSha256:sha(registry)}];
  publication.current.index.getFrozen=vi.fn(()=>registry);
  x.reader.query.mockImplementation(async(sql:string,params?:string[])=>{
   if(sql.startsWith("WITH read_clock AS MATERIALIZED")){
    expect(params).toEqual(["reviewed.json"]);throw Error("SYNTHETIC_REVIEWED_TASK_READ_BOUNDARY");
   }
   return {rowCount:0,rows:[]};
  });
  const material={trust:f.trust,preReviewWire:privateP6StandaloneT6PreReviewEnvelope(f.preReview),independentReviewerPublicKeyPem:f.trust.independentReviewerPublicKeyPem};
  x.input.readStandaloneReview=vi.fn(()=>material);
  return {peer,reviewed,witnessed,material};
 }
 it("S012/T224 selects the signed standalone task instead of an earlier unreviewed peer without witnessed custody",async()=>{const x=f();try{
  const {peer,reviewed}=signedStandalone(x);x.resources.preflight.mockRejectedValue(Error("WITNESSED_T24_CUSTODY_NOT_APPROVED"));
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("SYNTHETIC_REVIEWED_TASK_READ_BOUNDARY");
  expect(x.resources.preflightStandalone).toHaveBeenCalledTimes(1);expect(x.input.readStandaloneReview).toHaveBeenCalledTimes(1);expect(x.input.readStandaloneReview).toHaveBeenCalledWith([peer.expectedPacketSha256,reviewed.expectedPacketSha256]);
  expect(x.resources.preflight).not.toHaveBeenCalled();expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false;publication.clock=null}});
 it("F042: standalone-only automatic planning excludes unapproved witnessed custody without downgrading explicit failure",async()=>{const x=f();try{
  const {witnessed}=mixed(x);
  Object.assign(publication.page,{eligibleCount:1,totalCandidateCount:1,pageCandidateCount:1,privateCandidates:[witnessed],privateDecisions:[planningDecision(witnessed)]});
  x.resources.compiled.witnessedT24CustodyApproved=false;
  x.resources.preflight.mockRejectedValue(Error("WITNESSED_T24_CUSTODY_NOT_APPROVED"));
  const optional=vi.fn(()=>{throw Error("UNUSED_STANDALONE_REVIEW")});x.input.readStandaloneReview=optional;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toBeInstanceOf(P6ConditionalPostPlanningUnavailable);
  expect(x.resources.preflight).not.toHaveBeenCalled();expect(x.resources.preflightStandalone).not.toHaveBeenCalled();
  expect(publication.read).not.toHaveBeenCalled();expect(optional).not.toHaveBeenCalled();expect(x.publisher.query).not.toHaveBeenCalled();
  x.input.prePacketSha256=witnessed.expectedPacketSha256;
  const e=await publishP6OneConditionalPost(x.input).catch(e=>e);
  expect(e).toBeInstanceOf(Error);expect(e).not.toBeInstanceOf(P6ConditionalPostPlanningUnavailable);
  expect(e.message).toBe("WITNESSED_T24_CUSTODY_NOT_APPROVED");expect(x.resources.preflight).toHaveBeenCalledTimes(1);
  expect(publication.read).not.toHaveBeenCalled();expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false;publication.clock=null}});
 it("S012/T224 preserves explicit standalone selection and refuses a signed review for a different peer before reading PRE",async()=>{const x=f();try{
  const {peer,reviewed}=signedStandalone(x);x.input.prePacketSha256=peer.expectedPacketSha256;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("STANDALONE_T6_REVIEW_NOT_IN_SELECTED_SCOPE");
  expect(publication.read).not.toHaveBeenCalled();expect(x.publisher.query).not.toHaveBeenCalled();
  x.input.prePacketSha256=reviewed.expectedPacketSha256;
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("SYNTHETIC_REVIEWED_TASK_READ_BOUNDARY");
  expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false;publication.clock=null}});
 it("S012/T224 missing or invalid standalone custody is a local HOLD before PRE read and never an empty or witnessed success",async()=>{const x=f();try{
  const {material}=signedStandalone(x);x.input.readStandaloneReview=vi.fn(()=>undefined);
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("STANDALONE_T6_SIGNED_PRE_REVIEW_REQUIRED");
  expect(x.resources.preflightStandalone).not.toHaveBeenCalled();expect(publication.read).not.toHaveBeenCalled();
  x.input.readStandaloneReview=vi.fn(()=>({...material,preReviewWire:{...material.preReviewWire,preWire:{...material.preReviewWire.preWire,signatureBase64:Buffer.alloc(64).toString("base64")}}}));
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow();expect(publication.read).not.toHaveBeenCalled();
  expect(x.resources.preflight).not.toHaveBeenCalled();expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false;publication.clock=null}});
 // Real signed synthetic PRE/POST packet, shared original-read and append
 // I/O adapters only. The conditional selector and original task binding
 // run unchanged. The shared read/append path has real PG16 coverage in
 // the native orphan fixture.
 function orphan(x:ReturnType<typeof f>){
  publication.recovery=true;
  const v=phase6StandaloneT6PostFixture(),o=v.preReview.privatePreReceipt.observation,s=v.sourceScope,
   now="2035-11-25T05:55:00.000Z",expiry="2035-11-25T23:00:00.000Z",postKey=key(),delegation=sha("native delegation"),indexSha=sha("original index");
  const n={reviewedFrameSha256:s.frameSha256,reviewedProviderContractSha256:s.providerContractSha256,reviewedProviderPriceSha256:sha("price"),
   reviewedCategoryBudgetSha256:sha("budget"),externalPostContentsAndBudgetEvidenceSha256:sha("review"),maximumIndexRevision:1024,maximumPrivateRetentionHours:24,expectedPublisherSessionLogin:"phase6_private_publisher_login_fixture"};
  publication.native.mockReturnValue(n);publication.clock=now;
  const c=x.resources.compiled as any;
  Object.assign(c,{witnessedT24CustodyApproved:false,policy:{...v.p,requestPolicy:{nativeDelegationSha256:delegation,dispatchLeadSeconds:600,dispatchWindowSeconds:300,prearmLeadSeconds:1800}},
   policySha256:sha("conditional policy"),trust:{prePublicKeyPem:v.trust.prePublicKeyPem,postPublicKeyPem:v.trust.postPublicKeyPem},
   prePolicy:{contract:v.contract,profile:v.profile},preProofReviewerFingerprintSha256:v.p.independentReviewerSpkiSha256});
  c.dailyPolicy.conditionalLaterPermitReview={standaloneNoT24ProtocolSha256:v.p.standaloneNoT24ProtocolSha256};
  x.input.runDayIndex=o.runDayIndex;x.input.sourceQuerySha256=s.queryDigestSha256;
  x.input.authority={expectedPolicySha256:delegation,postReviewerKey:postKey.privateKey};
  x.input.trust={reviewedCodeSha:v.p.reviewedCodeSha,manifestSha256:o.manifestSha256,rightsSha256:o.rightsSha256,postReviewerPublicKeyPem:postKey.pem,
   postReviewerFingerprintSha256:postKey.fp,expectedReaderSessionLogin:"phase6_private_reader_login_fixture"};
  const sourcePath="data-collection/phase5/frozen/source_orphan_registry.json",laterPath="data-collection/phase5/frozen/later_orphan_registry.json";
  const sourceBytes=Buffer.from(JSON.stringify({entries:[{expectedQueryDigestSha256:s.queryDigestSha256}]})),
   laterBytes=Buffer.from(JSON.stringify({entries:[{expectedQueryDigestSha256:s.queryDigestSha256,expectedHorizon:"T-6h",expectedPacketSha256:v.stage14TaskPacketSha256,filePath:"original-pre.json"}]}));
  const source={lane:"SOURCE",runDayIndex:o.runDayIndex,filePath:sourcePath,fileSha256:sha(sourceBytes),shardIndex:1,hardLatestUtc:"2035-11-25T05:00:00.000Z"};
  const later={lane:"LATER_PRE",runDayIndex:o.runDayIndex,filePath:laterPath,fileSha256:sha(laterBytes),shardIndex:1,hardLatestUtc:"2035-11-25T06:00:00.000Z"};
  const current={day:{wire:{review:{retentionNotAfterUtc:expiry,validUntilUtc:expiry}}},index:{redactedSummary:{indexSha256:indexSha,observedDbClockUtc:now},
   privateParsedIndex:{revision:9,entries:[source,later]},getFrozen:(path:string)=>path===sourcePath?sourceBytes:laterBytes}};
  publication.current=current;
  const candidate={flightInstanceId:o.serviceKey,expectedPacketSha256:v.stage14TaskPacketSha256,expectedSelectedTNativeUtc:o.firstScheduledDepartureUtc};
  const page={status:"ACTUAL_CONDITIONAL_T6_POST_PRE_CANDIDATE_PAGE_NO_GO",providerCalls:0,databaseWrites:0,postPacketsIssued:0,phase6PaidGo:false,
   privateCandidates:[candidate],privateDecisions:[{flightInstanceId:o.serviceKey,status:"ACTUAL_RETAINED_CONDITIONAL_T6_FOR_POST_REVIEW"}],
   privateSourceScope:{queryDigestSha256:s.queryDigestSha256,horizon:"T-6h"},privateReviewedFrameSha256:s.frameSha256,runDayIndex:o.runDayIndex,
   privateSourceRegistryPath:sourcePath,privateSourceRegistrySha256:sha(sourceBytes),privateIndexSha256:indexSha,privateSourceQueryRetentionNotAfterUtc:expiry,
   privateSourceQueryBytes:Buffer.from(JSON.stringify({queryDigestSha256:s.queryDigestSha256,manifestSha256:o.manifestSha256,plan:{openapiSha256:s.providerContractSha256,
    localFrom:"2035-11-25T19:00",localTo:"2035-11-25T23:00",ianaTimezone:"Asia/Singapore",acquisition:{icao:o.originIcao,slot:s.slot,runDayIndex:o.runDayIndex,horizon:"T-6h",serviceWindowStartUtc:s.serviceWindowStartUtc,serviceWindowEndUtc:s.serviceWindowEndUtc}}}))};
  const actual={status:"ACTUAL_STANDALONE_T6_PRE_GROUP_VERIFIED_NO_PAID_GO",providerCalls:0,databaseWrites:0,phase6PaidGo:false,observedDbClockUtc:now,
   privateTaskPacketSha256:v.stage14TaskPacketSha256,privatePre:v.preReview.privatePreReceipt,privateSourceScope:s,privateAnchor:v.anchor,privateFragments:v.group.fragments};
  const signed=buildP6ConditionalPostPacket({resources:x.resources as any,actual,page,current,authority:x.input.authority,trust:x.input.trust,githubRunId:x.input.githubRunId,
   prePacketExpiresAtUtc:expiry,standalone:{trust:v.trust,preReviewWire:privateP6StandaloneT6PreReviewEnvelope(v.preReview),prePacketBytes:v.prePacketBytes,independentReviewerPublicKeyPem:v.trust.independentReviewerPublicKeyPem}});
  const packet=JSON.parse(signed.privatePacketBytes.toString("utf8")),review=signed.privateWire.review,
   receipt={privateBytes:signed.privatePacketBytes,redactedSummary:{observedDatabaseClockUtc:now}},stored={pins:signed.privatePins,wire:signed.privateWire,publicKeyPem:postKey.pem};
  const retained={status:"EXACT_EXISTING_POST",packet,receipt,stored};
  publication.existing.mockReset().mockResolvedValue(retained);publication.receipt.mockReset().mockResolvedValue(receipt);
  const hit={lane:"POST",runDayIndex:o.runDayIndex,shardIndex:review.shardIndex,filePath:review.logicalPath,fileSha256:review.contentSha256,
   sourceRegistryFilePath:sourcePath,sourceRegistrySha256:sha(sourceBytes),notBeforeUtc:"2035-11-25T13:30:00.000Z",hardLatestUtc:packet.reviewed.postDispatchHardLatestUtc};
  const next={status:"DELEGATED_POST_DAY_APPEND_AWAIT_PUBLICATION_NO_GO",indexSha256:sha("append index"),revision:10,privateWire:{review:{retentionNotAfterUtc:expiry}}};
  const after={...current,index:{...current.index,redactedSummary:{indexSha256:next.indexSha256,observedDbClockUtc:now},
   privateParsedIndex:{revision:10,entries:[source,later,hit]},getFrozen:(path:string)=>path===hit.filePath?signed.privatePacketBytes:current.index.getFrozen(path)}};
  publication.read.mockReset().mockResolvedValue(current);
  publication.append.mockReset().mockReturnValue(next);
  publication.publishIndex.mockReset().mockImplementation(async()=>{publication.read.mockResolvedValue(after);});
  Object.assign(x.resources,{preflightStandalone:vi.fn().mockResolvedValue(now),readStandalonePre:vi.fn().mockResolvedValue(actual)});
  x.input.readStandaloneReview=vi.fn(()=>{throw Error("NO_NEW_PRE_REVIEW");});
  publication.page=null; // recovery must not even read the candidate page
  x.reader.query.mockImplementation(async(sql:string)=>{
   if(sql.startsWith("SELECT content_sha256"))return {rowCount:1,rows:[{content_sha256:review.contentSha256}]};
   if(sql.startsWith("WITH read_clock AS MATERIALIZED"))return {rowCount:1,rows:[{kind:"LATER_PRE_PACKET",run_day_index:o.runDayIndex,content_sha256:v.stage14TaskPacketSha256,
    reviewed_code_sha:v.p.reviewedCodeSha,manifest_sha256:o.manifestSha256,rights_sha256:o.rightsSha256,retention_not_after_utc:new Date(expiry),committed_at_utc:new Date("2035-11-25T05:45:00.000Z"),packet_read_at:new Date(now),payload_read_allowed:true,payload_bytes:v.prePacketBytes}]};
   return {rowCount:0,rows:[]};
  });
  return {retained,after,hit,signed,v,page,actual,current,source,later,sourceBytes};
 }
 it.each(["unapproved witness","explicit selector","index drift","clock regression","actual read failure","capacity"])("F042/F033 W068/H068 W076/H076: authenticated final PRE review window loss is local only (%s)",async mode=>{const x=f();try{
  const a=orphan(x),v=a.v;
  publication.recovery=false;
  const early="2035-11-25T13:27:59.000Z",late="2035-11-25T13:28:00.000Z";
  // W=14:00, prearm=13:30, original margin=120s. The first exact
  // task and actual scoped PRE read are live; final signed day crosses
  // precisely the publication lead. The witnessed peer has later W.
  const first=a.page.privateCandidates[0],peer={flightInstanceId:"leg:g5a:"+sha("later live witness"),expectedPacketSha256:sha("later live packet"),
   expectedSelectedTNativeUtc:"2035-11-25T12:30:00.000Z",expectedT24ReceiptSha256:sha("later witness")};
  const candidates=[first,peer];
  publication.page={...a.page,remainingAfterPageCount:0,eligibleCount:2,totalCandidateCount:2,pageCandidateCount:2,
   privateCandidates:candidates,privateDecisions:candidates.map(p=>planningDecision(p)),observedDbClockUtc:early,
   privateDayIndexRetentionNotAfterUtc:"2035-11-25T23:00:00.000Z",privateDayIndexValidUntilUtc:"2035-11-25T23:00:00.000Z",
   privateDayIndexExistingHardLatestUtc:"2035-11-25T06:00:00.000Z"};
  const registry=Buffer.from(JSON.stringify({entries:candidates.map((p,i)=>({expectedQueryDigestSha256:x.input.sourceQuerySha256,
   expectedHorizon:"T-6h",expectedPacketSha256:p.expectedPacketSha256,filePath:i?"live-peer.json":"original-pre.json"}))}));
  const current={...a.current,index:{...a.current.index,
   redactedSummary:{...a.current.index.redactedSummary,observedDbClockUtc:early},
   privateParsedIndex:{revision:9,entries:[a.source,{...a.later,fileSha256:sha(registry)}]},
   getFrozen:(p:string)=>p===a.source.filePath?a.sourceBytes:registry}};
  const fresh={...current,index:{...current.index,redactedSummary:{...current.index.redactedSummary,observedDbClockUtc:late,
   indexSha256:mode==="index drift"?sha("changed index"):current.index.redactedSummary.indexSha256},
   privateParsedIndex:{...current.index.privateParsedIndex,revision:mode==="capacity"?1024:9}}};
  publication.current=current;publication.read.mockReset().mockResolvedValueOnce(current).mockResolvedValue(fresh);
  publication.clock=early;x.resources.preflightStandalone.mockResolvedValue(early);
  const raw=Buffer.from(v.prePacketBytes),paths:string[]=[];
  x.input.readStandaloneReview=vi.fn(()=>({trust:v.trust,preReviewWire:privateP6StandaloneT6PreReviewEnvelope(v.preReview),independentReviewerPublicKeyPem:v.trust.independentReviewerPublicKeyPem}));
  const readActual=vi.fn(async()=>{
   if(mode==="actual read failure")throw Error("SYNTHETIC_ACTUAL_READ_FAILURE");
   publication.clock=late;
   return {...a.actual,observedDbClockUtc:mode==="clock regression"?"2035-11-25T13:27:58.999Z":early};
  });
  Object.assign(x.resources,{readStandalonePre:readActual});
  x.reader.query.mockImplementation(async(sql:string,args?:string[])=>{
   if(sql.startsWith("WITH read_clock AS MATERIALIZED")){
    paths.push(args![0]);if(args![0]==="live-peer.json")throw Error("SYNTHETIC_LIVE_PEER_READ");
    return {rowCount:1,rows:[{kind:"LATER_PRE_PACKET",run_day_index:x.input.runDayIndex,content_sha256:first.expectedPacketSha256,
     reviewed_code_sha:x.input.trust.reviewedCodeSha,manifest_sha256:x.input.trust.manifestSha256,rights_sha256:x.input.trust.rightsSha256,
     payload_bytes:raw,retention_not_after_utc:new Date("2035-11-25T23:00:00.000Z"),committed_at_utc:new Date("2035-11-25T05:45:00.000Z"),
     packet_read_at:new Date(early),payload_read_allowed:true}]};
   }
   return {rowCount:0,rows:[]};
  });
  if(mode==="explicit selector")x.input.prePacketSha256=first.expectedPacketSha256;
  const expected={"unapproved witness":"NO_PROSPECTIVE_CONDITIONAL_T6_POST_WINDOW","explicit selector":"PROSPECTIVE_PREARM_OR_CAPACITY","index drift":"ACTUAL_PRE_AND_PHYSICAL_SOURCE_SCOPE",
   "clock regression":"CANDIDATE_PACKET_READ_CLOCK","actual read failure":"SYNTHETIC_ACTUAL_READ_FAILURE","capacity":"PROSPECTIVE_PREARM_OR_CAPACITY"}[mode];
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow(expected);
  // The fixture's compiled policy is standalone-only. A later witnessed
  // member is not an authorized fallback, even after a genuine clock loss.
  expect(paths).toEqual(["original-pre.json"]);
  expect(readActual).toHaveBeenCalledTimes(1);expect(raw.every(b=>b===0)).toBe(true);
  expect(x.publisher.query).not.toHaveBeenCalled();expect(publication.publishIndex).not.toHaveBeenCalled();
 }finally{publication.recovery=false;publication.active=false;publication.clock=null}});
 it("F023/F042 recovers only the original signed conditional packet after interrupted append, never reinserts",async()=>{const x=f();try{
  const a=orphan(x);
  const result=await publishP6OneConditionalPost(x.input);
  expect(result).toMatchObject({status:"CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO",indexRevision:10,postPacketSha256:a.hit.fileSha256,providerCalls:0,paidReservations:0,phase6PaidGo:false});
  expect(publication.existing).toHaveBeenCalledTimes(1);
  expect((x.resources as any).readStandalonePre).toHaveBeenCalledTimes(1);
  expect(publication.append.mock.calls[0][0].signedPacket.privatePacketBytes).toEqual(a.signed.privatePacketBytes);
  expect(publication.append.mock.calls[0][0].signedPacket.privateWire).toEqual(a.signed.privateWire);
  expect(publication.publishIndex).toHaveBeenCalledTimes(1);expect(x.publisher.query).not.toHaveBeenCalled();
  expect(x.input.readStandaloneReview).not.toHaveBeenCalled();
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow("EXISTING_QUERY_POST_ALREADY_INDEXED_NO_REPLAY");
  expect(publication.publishIndex).toHaveBeenCalledTimes(1);expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.recovery=false;publication.active=false;publication.clock=null}});
 it.each(["indexed","elapsed","registry conflict","selector conflict","unknown read"])("F042 W068/H068 W069/H069: automatic exact orphan disposition %s preserves no replay",async mode=>{const x=f();try{
  const a=orphan(x);
  x.input.automaticPlanning=true;
  if(mode==="indexed"||mode==="registry conflict"){
   const hit=mode==="registry conflict"?{...a.hit,sourceRegistrySha256:sha("wrong registry")}:a.hit;
   publication.read.mockResolvedValue({...a.after,index:{...a.after.index,privateParsedIndex:{...a.after.index.privateParsedIndex,entries:[a.source,a.later,hit]}}});
  }
  if(mode==="elapsed")publication.read.mockResolvedValue({...a.current,index:{...a.current.index,redactedSummary:{...a.current.index.redactedSummary,observedDbClockUtc:"2035-11-25T13:28:00.000Z"}}});
  if(mode==="selector conflict")x.input.prePacketSha256=a.v.stage14TaskPacketSha256;
  if(mode==="unknown read")publication.read.mockRejectedValue(Error("UNKNOWN_READ_ACK"));
  const err=await publishP6OneConditionalPost(x.input).catch(e=>e);
  if(mode==="indexed"||mode==="elapsed"){
   expect(err).toBeInstanceOf(P6ConditionalPostPlanningUnavailable);
   expect(err.message).toContain(mode==="indexed"?"EXISTING_QUERY_POST_ALREADY_INDEXED_NO_REPLAY":"EXISTING_QUERY_POST_PREARM_ELAPSED_NO_REPLAY");
  }else{
   expect(err).toBeInstanceOf(Error);expect(err).not.toBeInstanceOf(P6ConditionalPostPlanningUnavailable);
   expect(err.message).toContain(mode==="registry conflict"?"EXISTING_PHYSICAL_REQUEST_CONFLICT_NO_REPLAY":mode==="selector conflict"?"EXPLICIT_QUERY_SCOPE":"UNKNOWN_READ_ACK");
  }
  expect(x.reader.query.mock.calls.filter(([sql])=>sql.startsWith("WITH read_clock AS MATERIALIZED"))).toHaveLength(0);
  expect(x.resources.preflightStandalone).not.toHaveBeenCalled();
  expect(x.resources.preflight).not.toHaveBeenCalled();
  expect(x.input.readStandaloneReview).not.toHaveBeenCalled();
  expect(x.publisher.query).not.toHaveBeenCalled();expect(publication.publishIndex).not.toHaveBeenCalled();
 }finally{publication.recovery=false;publication.active=false;publication.clock=null}});
 it.each(["wrong PRE","expired","lost append","changed retained PRE"])("F023/F042 original conditional recovery refuses %s without new packet",async mode=>{const x=f();try{
  const a=orphan(x);
  if(mode==="wrong PRE")x.input.prePacketSha256=sha("another task");
  if(mode==="expired")publication.existing.mockResolvedValue({status:"POST_PHYSICAL_REQUEST_ALREADY_EXPIRED_NO_REPLAY"});
  if(mode==="lost append")publication.publishIndex.mockRejectedValue(Error("UNKNOWN_APPEND_ACK"));
  if(mode==="changed retained PRE")(x.resources as any).readStandalonePre.mockResolvedValue({status:"ACTUAL_STANDALONE_T6_PRE_GROUP_VERIFIED_NO_PAID_GO",privateTaskPacketSha256:sha("another task")});
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow();
  expect(x.publisher.query).not.toHaveBeenCalled();expect(x.input.readStandaloneReview).not.toHaveBeenCalled();
  expect(publication.publishIndex).toHaveBeenCalledTimes(mode==="lost append"?1:0);
 }finally{publication.recovery=false;publication.active=false;publication.clock=null}});
 it.each(["incomplete","stale","index drift","foreign selector","unknown read","existing packet","PRE window open"])("keeps %s as HOLD, never censored",async mode=>{const x=f();try{
  if(mode==="incomplete")publication.page.remainingAfterPageCount=1;
  if(mode==="stale")publication.current.index.redactedSummary.observedDbClockUtc="2035-11-25T05:08:00.001Z";
  if(mode==="index drift")publication.current.index.redactedSummary.indexSha256=sha("other current");
  if(mode==="foreign selector")x.input.prePacketSha256=sha("unreviewed PRE");
  if(mode==="unknown read")publication.read.mockRejectedValue(Error("synthetic lost read ACK"));
  if(mode==="existing packet")x.reader.query.mockResolvedValue({rowCount:1,rows:[{content_sha256:sha("retained original packet")}]});
  if(mode==="PRE window open")publication.page.privateSourceScope.expectedServiceWindowEndUtc="2035-11-25T15:00:00.000Z";
  await expect(publishP6OneConditionalPost(x.input)).rejects.toThrow();expect(x.publisher.query).not.toHaveBeenCalled();
 }finally{publication.active=false}});
});

describe("same-original physical observability stays separate",()=>{
 function actual(){const c={retainedCutoffSafePre:1,matchedNativePost:0,idlessExactReportedService:0,idlessDepartureQueryContextService:1,postAbsent:0,idlessServiceNotObserved:0,reportedGateBeforeRunway:0,idlessServiceReportedGateBeforeRunway:1,reportedGateAfterRunway:0,idlessServiceReportedGateAfterRunway:0};
  return {schema:"v39.phase6.actual-post-outcome-observability.v1",status:"COMMITTED_POST_MATCHED_PRE_FIELD_OBSERVABILITY_NOT_ACTUAL_LABEL",
   preScope:"CURRENTLY_RETAINED_PRE_IN_EXACT_PHYSICAL_SERVICE_PARTITION",fullStudyDenominatorCertified:false,
   originalPostDepartureRows:5,postGenericScheduledRows:5,postRevisedRows:2,postRunwayRows:1,byHorizon:{"T-24h":c,"T-6h":c,"T-90m":c},actualGateOutNumericCandidates:0,physicalGateOutLabels:0,physicalRunwayLabels:0,providerCalls:0,privateBody:"NEVER_PERSIST"};}
 it("T162 retains the native-only horizon denominator without a raw or physical-label claim",()=>{const out=p6ConditionalExecutionPhysicalObservability(actual());expect(out).toMatchObject({
  schema:"v39.phase5b.same-original-physical-field-observability.v2",postRevisedRows:2,postRunwayRows:1,idlessReportedServiceObservations:3,reportedGateBeforeRunwayObservations:3,physicalGateOutLabels:0,
  preMatchScope:"RETAINED_NATIVE_OPERATING_LEG_PRE_ONLY_EXCLUDES_CONDITIONAL_PRE",retainedNativePreHorizonObservations:3,conditionalPreCoverageAssessed:false,fullStudyDenominatorCertified:false});expect(JSON.stringify(out)).not.toContain("NEVER_PERSIST");});
 it("T162 discloses that global original fields with zero native PRE are not assessed conditional coverage",()=>{
  const a=actual(),zero=Object.fromEntries(Object.keys(a.byHorizon["T-6h"]).map(k=>[k,0]));
  const out=p6ConditionalExecutionPhysicalObservability({...a,byHorizon:{"T-24h":zero,"T-6h":zero,"T-90m":zero}});
  expect(out).toMatchObject({originalPostDepartureRows:5,postGenericScheduledRows:5,postRevisedRows:2,postRunwayRows:1,
   retainedNativePreHorizonObservations:0,matchedNativePostObservations:0,idlessReportedServiceObservations:0,
   preMatchScope:"RETAINED_NATIVE_OPERATING_LEG_PRE_ONLY_EXCLUDES_CONDITIONAL_PRE",conditionalPreCoverageAssessed:false,
   actualGateOutNumericCandidates:0,physicalGateOutLabels:0,physicalRunwayLabels:0});
 });
 it.each([{status:"HOLD"},{physicalGateOutLabels:1},{postRunwayRows:-1},{byHorizon:{}},{preScope:undefined},{preScope:"ALL_PRE"},{fullStudyDenominatorCertified:true}])("refuses incomplete or invented evidence %j",patch=>{expect(()=>p6ConditionalExecutionPhysicalObservability({...actual(),...patch})).toThrow();});
 it.each([undefined,-1,0,Number.MAX_SAFE_INTEGER])("T162 refuses an absent, invalid, undercounted or overflowing native denominator %s",n=>{
  const a=actual(),c={...a.byHorizon["T-6h"],retainedCutoffSafePre:n};
  expect(()=>p6ConditionalExecutionPhysicalObservability({...a,byHorizon:{"T-24h":c,"T-6h":c,"T-90m":c}})).toThrow(/PHYSICAL_OBSERVABILITY/);
 });
});

describe("reachable protected workflow contracts",()=>{
 const source=readFileSync(".github/workflows/phase5-one-signed-day-source-child-dispatch.yml","utf8"),post=readFileSync(".github/workflows/phase5-one-signed-future-post-v0083-main-manual.yml","utf8"),commission=readFileSync(".github/workflows/phase5b-conditional-post-commission.yml","utf8");
 it("isolates the POST compiler to the PRE lane; proof and publisher receive only standalone public trust",()=>{
  const lane=source.split("- name: Preflight independent PRE lane role")[1].split("- name: Preflight independent PRE proof role")[0];
  expect(lane).toContain("P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256");expect(lane).toContain("P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64");expect(lane).not.toContain("P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64");expect(lane).toContain("start lane");
  const proof=source.split("- name: Preflight independent PRE proof role")[1].split("- name:")[0],
    publisher=source.split("- name: Preflight independent PRE publisher role")[1].split("- name:")[0],
    acquisition=source.split("- name: Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child")[1].split("- name:")[0];
   for(const step of [proof,publisher]){
    expect(step).toContain("P6_STANDALONE_T6_SCHEDULE_POLICY_BASE64");
    expect(step).toContain("P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256");
    expect(step).toContain("P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64");
    expect(step).toContain("V39_PHASE6_PROCESS_ARMED: '0'");
    for(const forbidden of ["P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256","P6_CONDITIONAL_POST_POLICY_BASE64","P6_NATIVE_POST_POLICY_BASE64","P6_PHASE7_POST_PRESERVATION_POLICY_BASE64","P6_PHASE7_POST_OUTCOME_PRIVATE_KEY_BASE64","P5_V39_OTHER_REST_RESERVE_DATABASE_URL","P5_V39_OTHER_REST_REVIEW_DATABASE_URL","AERODATABOX_API_KEY:","RAPIDAPI_KEY:","P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PRIVATE_KEY_BASE64"])
     expect(step).not.toContain(forbidden);
   }
   expect(proof).not.toContain("P6_PRIVATE_PUBLISHER_DATABASE_URL");
   expect(publisher).not.toContain("PRIVATE_KEY_BASE64");
   expect(acquisition).not.toContain("P6_STANDALONE_T6_SCHEDULE_POLICY");
   expect(acquisition).not.toContain("PRIVATE_KEY_BASE64");
 });
 it("routes production reviewer and stored child through the fixed wrapper and preserves native entry",()=>{
  const paid=post.split("  exact-signed-one-v0083-future-post:")[1].split("  actual-post-partition-disposable-pg16:")[0];
  expect(paid).toContain("timeout-minutes: 20");expect(paid).toContain("scripts/v39_phase6_conditional_post_runtime_v39.ts reviewer start reviewer");expect(paid).toContain("scripts/v39_phase6_conditional_post_runtime_v39.ts child");
  expect(paid).toContain('scripts/v39_phase5_one_signed_future_post_outcome_v0083_owner_v39.ts "$RELEASE_FILE"');expect(paid).toContain("Upload actual conditional POST execution receipt");expect(paid).toContain("retention-days: 3");
  const acquisition=paid.split("- name: Exactly one future V0083 reviewed OUTCOME GET plus source original")[1].split("- name: Upload actual")[0];expect(acquisition).not.toContain("PRIVATE_KEY_BASE64");expect(acquisition).not.toContain("P6_PRIVATE_PUBLISHER_DATABASE_URL");
 });
 it("admits CI offline only and protects commission/publication; metadata artifacts retain no raw policy",()=>{
  const entry=readFileSync("scripts/v39_phase5b_conditional_post_commission_v39.ts","utf8");
  expect(entry).toContain('compileP6ConditionalSchedulePolicy(e,undefined,true)');
  expect(entry).toContain('r.preflight("NONPAID_COMMISSION",c.witnessedT24CustodyApproved?"WITNESSED":"STANDALONE")');
  expect(commission).toContain("conditional-post-offline-contract:");expect(commission).toContain("github.event_name == 'pull_request' || github.event_name == 'push'");
  const verifyBlock=commission.split("  verify-conditional-post-commission:")[1].split("  publish-one-conditional-post:")[0],publishBlock=commission.split("  publish-one-conditional-post:")[1];
  expect(verifyBlock).toContain("github.event_name == 'push'");expect(verifyBlock).toContain("github.event_name == 'workflow_dispatch'");
  expect(verifyBlock).toContain("P6_PHASE5B_RUNTIME_EXECUTABLE_SHA: ${{ github.event_name == 'push' && github.sha || vars.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA }}");
  expect(verifyBlock).toContain("P6_PHASE5B_DERIVATION_EXECUTABLE_SHA: ${{ github.event_name == 'push' && github.sha || vars.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA }}");
  expect(publishBlock).toContain("github.event_name == 'workflow_dispatch'");expect(publishBlock).not.toContain("github.event_name == 'push'");
  expect(commission).not.toContain("AERODATABOX_API_KEY:");expect(commission).not.toContain("P5_V39_OTHER_REST_RESERVE_DATABASE_URL:");expect(commission).not.toContain("actions: write");
  expect(commission.match(/retention-days: 3/g)).toHaveLength(2);expect(commission).toContain("conditional-post-commission.json");expect(commission).toContain("conditional-post-publication.json");
 });
 it("keeps standalone evidence on the publisher and wires the existing protected receiver and settlement",()=>{
  const publish=commission.split("  publish-one-conditional-post:")[1],runtime=readFileSync("server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39.ts","utf8"),
   verify=commission.split("  verify-conditional-post-commission:")[1].split("  publish-one-conditional-post:")[0],
   role=readFileSync("scripts/v39_phase7_local_post_review_roles_v39.ts","utf8");
  expect(verify).not.toContain("P6_PHASE7_PRE_PROOF_REVIEWER_PUBLIC_KEY_BASE64");
  expect(commission).toContain("tests/phase6_standalone_t6_post_producer_v39.test.ts");
  expect(commission).toContain("scripts/v39_phase7_local_post_review_roles_v39.ts");
  expect(commission).toContain("vitest run tests/phase6_conditional_schedule_producer_v39.test.ts tests/phase6_conditional_schedule_producer_integration_v39.test.ts tests/phase6_standalone_t6_post_producer_v39.test.ts");
  expect(publish).toContain("P6_STANDALONE_T6_SCHEDULE_POLICY_BASE64");expect(publish).toContain("P6_STANDALONE_T6_SCHEDULE_POLICY_SHA256");expect(commission).not.toContain("P6_STANDALONE_T6_PRE_REVIEW_BASE64");
  const producer=readFileSync("scripts/v39_phase6_conditional_post_producer_v39.ts","utf8");expect(producer).toContain("readP7AvailableStandaloneT6Reviews(reader,t,");expect(producer).not.toContain("P6_STANDALONE_T6_PRE_REVIEW_BASE64");
  expect(verify).not.toContain("P6_STANDALONE_T6_");
  expect(runtime).toContain("await (standalone?r.preflightStandalone():r.preflight())");expect(runtime).toContain("transport.issueStandalone");
  expect(runtime).toContain("r.verifyStandalonePostEnvelope");expect(runtime).toContain("settleP7StandaloneT6ConditionalSchedule");
  expect(role).toContain('if(q.op==="standalone")');expect(role).toContain("issueP6StandaloneT6PostRoleReview");
  expect(runtime).toContain("readP6StandaloneT6PostBinding(input.packet,compiled,observedDbClockUtc,input.committedPost.packet.githubRunId)");
  expect(runtime).toContain("bindP6StandaloneT6PlanningSourceScope(compiled,binding.page,binding.trust,binding.preReview)");
  expect(runtime).toContain("issueP6StandaloneT6PostReceipt");expect(runtime).toContain("privateP6StandaloneT6ActualPostEnvelope(issued)");
  expect(role).toContain("if(witnessed&&standalone)hold(\"EXACT_CONDITIONAL_PACKET_TIER\")");
  const route=role.split("if(witnessed||standalone){")[1],conditionalReaders=route.split("}else{")[0],nativeReaders=route.split("}else{")[1].split("\n  }\n  let authenticated")[0];
  expect(conditionalReaders).toContain("source=conditional.source");expect(conditionalReaders).toContain("preflightStandalone():conditional.preflight()");
  expect(conditionalReaders).not.toContain("new Pool(");expect(conditionalReaders).not.toContain("issuer.preflight()");
  expect(nativeReaders).toContain("sourcePool=new Pool(");expect(nativeReaders).toContain("group=new Pool(");expect(nativeReaders).toContain("await readP7RestrictedSourceClock(source);await issuer.preflight()");
 });
 it("existing recovery entry stays no-provider and executes the same conditional reviewer and settlement",()=>{
  const recovery=readFileSync(".github/workflows/phase6-stored-post-recovery-no-provider.yml","utf8"),runtime=readFileSync("server/lib/disruption/phase7StoredPostRecoveryAdmission_v39.ts","utf8");
  expect(recovery).toContain("vars.P6_PHASE7_POST_RECOVERY_ENABLED == '1'");expect(recovery).toContain("AERODATABOX_API_KEY: ''");expect(recovery).toContain("P5_V39_OTHER_REST_RESERVE_DATABASE_URL: ''");
  for(const mode of ["issue","publish","settle"])expect(recovery).toContain("scripts/v39_phase6_conditional_post_runtime_v39.ts recovery "+mode);
  expect(recovery).toContain("scripts/v39_phase6_conditional_post_runtime_v39.ts reviewer start reviewer");
  const branch=runtime.split("if(retained.privateSignedPacket.conditionalPostSourceBinding!==undefined||retained.privateSignedPacket.standaloneT6PostSourceBinding!==undefined)")[1].split("const opened=openPhase7ProtectedPostConsumer")[0];
  expect(branch).toContain("verifyPhase7RecoveryReceiptForAudit");expect(branch).toContain("opened.recoverCommitted(scope)");expect(branch).not.toMatch(/reserveP5|runP5SignedFuturePost|fetchFids|dispatch/);
 });
});

describe("T212 conditional store readiness combined actor and catalog census",()=>{
 it.each(["success","missing-shape","unvalidated-shape","drifted-shape","null-shape","writer-role","reader-role","writer-expiry","reader-expiry","reader-shape","query-error","begin-error","rollback-error","release-error"])("preserves exact actor, catalog and completed clock: %s",async mode=>{
  const expected=JSON.parse(readFileSync("data-collection/phase5b/reviews/v0116_expected_catalog.json","utf8"));
  const calls:{kind:string;q:string;args?:unknown[]}[]=[],releases:{kind:string;destroy:boolean}[]=[];
  const pool=(kind:"writer"|"reader")=>({connect:async()=>{let reads=0;return {
   release:(destroy:boolean)=>{
    releases.push({kind,destroy});
    if(mode==="release-error"&&kind==="writer")throw Error("SYNTHETIC_RELEASE");
   },
   query:async(q:string,args?:unknown[])=>{
    calls.push({kind,q,args});
    if(mode==="begin-error"&&kind==="writer"&&q==="BEGIN")throw Error("SYNTHETIC_BEGIN");
    if(mode==="rollback-error"&&kind==="writer"&&q==="ROLLBACK")throw Error("SYNTHETIC_ROLLBACK");
    if(/^(BEGIN|SET LOCAL|ROLLBACK)/.test(q))return {rows:[]};
    const combined=q.includes("AS exact_constraint"),ro=kind==="reader",role=ro?"phase7_bundle_reader_prod20261120":"phase7_bundle_writer_prod20261120";reads++;
    expect(reads).toBe(1);expect(combined).toBe(true);
    expect(q).toMatch(/^WITH checked AS MATERIALIZED \(SELECT /);expect(q).toContain(') SELECT clock_timestamp() AS db_clock,checked.* FROM checked');
    expect(args).toEqual([expected.newConstraintName,expected.newExpression]);expect(q).toContain('COLLATE "C"');
    if(mode==="query-error"&&kind==="writer")throw Error("SYNTHETIC_QUERY");
    const row:any={db_clock:new Date(mode===kind+"-expiry"?"2035-11-25T14:05:00.000Z":"2035-11-25T14:00:00.000Z"),
     actor:role,login:role,ro:ro?"on":"off",db:"neondb",replica:false,rolsuper:false,rolcreaterole:false,rolcreatedb:false,rolbypassrls:false,
     rolreplication:false,member:false,can_use:true,can_create:false,can_read:ro,can_read_any:ro,can_write:!ro,can_write_any:!ro,can_update:false,can_reference:false,can_mutate:false};
    if(combined)row.exact_constraint=!(kind==="writer"&&["missing-shape","unvalidated-shape","drifted-shape","null-shape"].includes(mode)||kind==="reader"&&mode==="reader-shape");
    if(mode==="null-shape"&&kind==="writer"&&combined)row.exact_constraint=null;
    if(mode===kind+"-role")row.actor="wrong";
    return {rows:[row]};
   }};}});
  const op=preflightP7ConditionalBundleStore(pool("writer") as any,pool("reader") as any,"2035-11-25T14:05:00.000Z");
  if(mode==="success"){await expect(op).resolves.toBe("2035-11-25T14:00:00.000Z");expect(calls.filter(x=>x.q.startsWith("WITH checked AS MATERIALIZED"))).toHaveLength(2);}
  else await expect(op).rejects.toThrow(mode.includes("shape")?"V0116_EXACT_INSTALLED_SHAPE":mode.includes("role")?"restricted-actor":mode.includes("expiry")?"database-research-expired":mode==="begin-error"?"SYNTHETIC_BEGIN":mode==="rollback-error"?"ROLLBACK_UNACKNOWLEDGED":mode==="release-error"?"SYNTHETIC_RELEASE":"SYNTHETIC_QUERY");
  expect(releases.every(x=>x.destroy===true)).toBe(true);expect(releases).toHaveLength(calls.filter(x=>x.q==="ROLLBACK").length);
  if(["begin-error","rollback-error","release-error"].includes(mode)){
   expect(releases).toEqual([{kind:"writer",destroy:true}]);
   expect(calls.filter(x=>x.q==="ROLLBACK")).toHaveLength(1);
   expect(calls.some(x=>x.kind==="reader")).toBe(false);
  }
 });
});

it("F007/F011/F048 protected commissioning reports fixed actionable stage and reason without leaking exception contents",()=>{
 expect(conditionalCommissionFailure("BUNDLE_STORAGE",Error("PHASE7_DURABLE_BUNDLE_REJECTED:restricted-actor"))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_BUNDLE_STORAGE_BUNDLE_ACTOR_ACL");
 expect(conditionalCommissionFailure("RESTRICTED_READERS",Error("HOLD_P6_CONDITIONAL_RUNTIME_COMPLETED_POLICY_CLOCK"))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_RESTRICTED_READERS_POLICY_CLOCK");
 expect(conditionalCommissionFailure("BUNDLE_STORAGE",Object.assign(Error("postgresql://secret@host/db"),{code:"42501"}))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_BUNDLE_STORAGE_DB_ACL");
 for(const value of [Error("HOLD_PRIVATE_SECRET_VALUE"),Error("PHASE7_DURABLE_BUNDLE_REJECTED:restricted-actor secret"),"secret",{message:"PHASE7_DURABLE_BUNDLE_REJECTED:restricted-actor",code:"SECRET"}])expect(conditionalCommissionFailure("BUNDLE_STORAGE",value)).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_BUNDLE_STORAGE_REDACTED");
 expect(conditionalCommissionFailure("secret",Error("secret"))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_REDACTED");
});

it("F007/F011/F048 session-bound restricted readers retain exact endpoint and verified TLS without pooled SET ROLE state",()=>{
 const base=new URL("postgresql://source_login:synthetic@ep-study-pooler.region.neon.tech/neondb?sslmode=require");
 const raw="postgresql://private_reader:synthetic@ep-study-pooler.region.neon.tech/neondb?sslmode=require&channel_binding=require";
 const direct=conditionalRestrictedReaderUrl(raw,"private_reader",base,true);
 expect(direct.hostname).toBe("ep-study.region.neon.tech");
 expect(direct.username).toBe("private_reader");
 expect(direct.password).toBe("synthetic");
 expect(direct.pathname).toBe("/neondb");
 expect(direct.searchParams.get("sslmode")).toBe("verify-full");
 expect(direct.searchParams.get("channel_binding")).toBe("require");
 expect(conditionalRestrictedReaderUrl(direct.toString(),"private_reader",base,true).toString()).toBe(direct.toString());
 expect(conditionalRestrictedReaderUrl(raw,"private_reader",base).hostname).toBe("ep-study-pooler.region.neon.tech");
 for(const wrong of [raw.replace("ep-study-pooler","ep-other-pooler"),raw.replace("private_reader","wrong_reader"),raw.replace("sslmode=require","sslmode=disable"),raw.replace("channel_binding=require","channel_binding=disable"),raw+"&sslmode=verify-full",raw+"&options=unsafe"])
  expect(()=>conditionalRestrictedReaderUrl(wrong,"private_reader",base,true)).toThrow("RESTRICTED_ENDPOINT");
 expect(conditionalCommissionFailure("RESTRICTED_READERS",Error("HOLD_P6_DAY_EPOCH_INDEX_NOT_RESTRICTED_REAL_NEON_PG16_ROLE_OR_ACL"))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_RESTRICTED_READERS_PRIVATE_READER_ROLE_ACL");
 expect(conditionalCommissionFailure("RESTRICTED_READERS",Error("REFUSED_P5_STAGE28_CROSS_GROUP_OR_ADMIN_RUNTIME_MEMBERSHIP"))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_RESTRICTED_READERS_SOURCE_ROLE_MEMBERSHIP");
 expect(conditionalCommissionFailure("RESTRICTED_READERS",Error("REFUSED_P5_STAGE28_NON_ISOLATED_ROLE_PRIVILEGE_MATRIX"))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_RESTRICTED_READERS_SOURCE_ROLE_ACL");
});

it("F007/F011/F048 owner admission preserves fixed current-main refusal categories",()=>{
 expect(conditionalCommissionFailure("OWNER_ADMISSION",Error("HOLD_P6_CONDITIONAL_POST_COMMISSION_EXACT_NONPAID_MAIN_OWNER_SCOPE"))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_OWNER_ADMISSION_OWNER_SCOPE");
 expect(conditionalCommissionFailure("OWNER_ADMISSION",Error("HOLD_P6_CONDITIONAL_POST_COMMISSION_CURRENT_MAIN_DRIFT"))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_OWNER_ADMISSION_CURRENT_MAIN_DRIFT");
 expect(conditionalCommissionFailure("OWNER_ADMISSION",Error("HOLD_P6_CONDITIONAL_POST_COMMISSION_MAIN_READBACK_TOKEN"))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_OWNER_ADMISSION_MAIN_READBACK_TOKEN");
});

it("F007/F011/F048 resolver admission preserves only finite nonsecret failure categories",()=>{
 const cases=[
  ["HOLD_P7_PROTECTED_PRE_RESOLVER_MISSING_POLICY","PRE_POLICY_MISSING"],
  ["HOLD_P7_PROTECTED_PRE_RESOLVER_UNCOMMISSIONED_POLICY","PRE_POLICY_SCOPE"],
  ["HOLD_P6_STORED_SOURCE_TRUST_MISSING_BOUNDED_TRUST","SOURCE_TRUST_MISSING"],
  ["HOLD_P6_STORED_SOURCE_TRUST_DRIFTED_STABLE_STUDY_PINS","SOURCE_TRUST_PINS"],
  ["HOLD_P6_STORED_SOURCE_TRUST_SEPARATE_POST_REVIEW_APPROVAL_REQUIRED","POST_TRUST_APPROVAL"],
  ["HOLD_P6_STORED_SOURCE_TRUST_DISTINCT_POST_REVIEWER_PINS_REQUIRED","POST_TRUST_REVIEWER_PINS"],
  ["HOLD_P7_SIGNED_POST_REVIEW_PROTECTED_POLICY","POST_REVIEW_POLICY"],
  ["HOLD_P7_SIGNED_POST_REVIEW_DISTINCT_SIGNER","POST_REVIEW_SIGNER"],
 ] as const;
 for(const [message,reason] of cases)
  expect(conditionalCommissionFailure("RESOLVER_ADMISSION",Error(message))).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_RESOLVER_ADMISSION_"+reason);
 for(const value of [Error("postgresql://secret@host/db"),Error("HOLD_P6_STORED_SOURCE_TRUST_SECRET_VALUE"),{message:"HOLD_P7_SIGNED_POST_REVIEW_PROTECTED_POLICY"}])
  expect(conditionalCommissionFailure("RESOLVER_ADMISSION",value)).toBe("HOLD_P6_CONDITIONAL_POST_COMMISSION_RESOLVER_ADMISSION_REDACTED");
});

it("W073/S005: optional witnessed POST compilation is independently scoped, strict on success and explicitly unavailable on refusal",()=>{
 const f=fixture(),c=compileP6ConditionalSchedulePolicy(f.env),active={...f.env,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:c.policyCommitmentSha256};
 const ready=prepareP6OptionalWitnessedPostEnvironment(active);
 expect(ready.status).toBe("READY");
 if(ready.status!=="READY")throw Error("expected exact compiled policy");
 expect(readP6ConditionalSchedulePolicyFromEnv(ready.env).policySha256).toBe(c.policySha256);
 expect(prepareP6OptionalWitnessedPostEnvironment({...active,P6_NATIVE_POST_POLICY_BASE64:""})).toEqual({status:"UNAVAILABLE",reason:"OPTIONAL_POST_CONFIGURATION_MISSING"});
 expect(prepareP6OptionalWitnessedPostEnvironment({...active,P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:sha("wrong commitment")})).toEqual({status:"UNAVAILABLE",reason:"HOLD_P6_CONDITIONAL_POST_COMMISSION_EXACT_ACTIVATION_COMMITMENT"});
 expect(prepareP6OptionalWitnessedPostEnvironment({...active,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"0"})).toEqual({status:"UNAVAILABLE",reason:"OPTIONAL_RECEIPTS_DISABLED"});
 expect(()=>prepareP6OptionalWitnessedPostEnvironment({...active,P6_PHASE7_PRE_POLICY_BASE64:""})).toThrow("HOLD_P7_PROTECTED_PRE_RESOLVER_MISSING_POLICY");
 expect(active).not.toHaveProperty("P6_CONDITIONAL_POST_POLICY_SHA256");
});


it("W073/H073 S005: malformed optional POST JSON or key cannot veto admitted base PRE, but strict POST still refuses",()=>{
 const f=fixture(),c=compileP6ConditionalSchedulePolicy(f.env),active={...f.env,P6_CONDITIONAL_POST_RECEIPTS_APPROVED:"1",P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256:c.policyCommitmentSha256};
 const malformed=Buffer.from('{"bad":'+ " ".repeat(120));
 const invalidObject=Buffer.from(" ".repeat(120)+"null");
 for(const stem of ["P6_PHASE7_POST_PRESERVATION_POLICY","P6_NATIVE_POST_POLICY"]){
  for(const bytes of [malformed,invalidObject]){
   const bad={...active,[stem+"_BASE64"]:bytes.toString("base64"),[stem+"_SHA256"]:sha(bytes)};
   expect(prepareP6OptionalWitnessedPostEnvironment(bad)).toEqual({status:"UNAVAILABLE",reason:"HOLD_P6_CONDITIONAL_POST_COMMISSION_PROTECTED_BASE_POLICY"});
   expect(()=>deriveP6ConditionalPostEnvironment(bad)).toThrow("PROTECTED_BASE_POLICY");
   expect(bad).not.toHaveProperty("P6_CONDITIONAL_POST_POLICY_BASE64");
  }
 }
 const broken=Buffer.from("not an Ed25519 public key").toString("base64");
 const badKey={...active,P6_PHASE7_POST_OUTCOME_REVIEWER_PUBLIC_KEY_BASE64:broken};
 expect(prepareP6OptionalWitnessedPostEnvironment(badKey)).toEqual({status:"UNAVAILABLE",reason:"HOLD_P6_CONDITIONAL_POST_COMMISSION_PUBLIC_KEY"});
 expect(()=>deriveP6ConditionalPostEnvironment(badKey)).toThrow("PUBLIC_KEY");
 // An actual shared PRE policy/authority fault is not optional absence.
 const badDaily={...active,P6_NONPAID_DAILY_POLICY_BASE64:malformed.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:sha(malformed)};
 expect(()=>prepareP6OptionalWitnessedPostEnvironment(badDaily)).toThrow("HOLD_P6_CONDITIONAL_SHARED_PRE_DAILY_POLICY");
 expect(()=>prepareP6OptionalWitnessedPostEnvironment({...active,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:broken})).toThrow("HOLD_P6_CONDITIONAL_SHARED_PRE_PUBLIC_KEY");
 expect(prepareP6OptionalWitnessedPostEnvironment(active).status).toBe("READY");
});
