import {readFileSync as readWorkflowFile} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {createHash,generateKeyPairSync} from "node:crypto";
import {admitP6PostcommitNativeAudit,redactP6PostcommitNativeAudit,reviewP6PostcommitNativeFeatures} from "../scripts/v39_phase6_stored_source_postcommit_native_audit_v39.mjs";
const hash="a".repeat(64),code="b".repeat(40),reader="phase6_private_reader_login_ci_native";
const key=generateKeyPairSync("ed25519").publicKey;
const pem=key.export({type:"spki",format:"pem"}).toString(),fp=createHash("sha256").update(key.export({type:"spki",format:"der"})).digest("hex");
const sha=b=>createHash("sha256").update(b).digest("hex");
const plan=Buffer.from(JSON.stringify({schema:"v39.phase6.reviewed-future-day-source-plan.v1",runDayIndex:1,reviewedRefreshTiming:{maxPopulationStalenessSeconds:4200}}));
const policy=Buffer.from(JSON.stringify({schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,approvedCodeSha:code,
 manifestSha256:hash,calendarSha256:hash,rightsSha256:hash,releaseSha256:hash,providerContractSha256:hash,
 dayPlanSha256s:Array.from({length:31},(_,i)=>({runDayIndex:i+1,sha256:i===0?sha(plan):sha(String(i))}))}));
const env=()=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_RUN_ID:"123456",GITHUB_SHA:code,V39_P5_ACTUAL_NATIVE_REVIEW_APPROVED_CODE_SHA:code,
 V39_P5_ACTUAL_NATIVE_REVIEW_OWNER_APPROVED:"1",P6_STORED_SOURCE_NATIVE_AUDIT_ENABLED:"1",
 P6_PRIVATE_SOURCE_TRANSPORT_INPUT:"stored",V39_P5_CHILD_CONFIRM:"ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET",
 V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",V39_PHASE6_PROCESS_ARMED:"0",ADB_AUTO_COLLECT:"0",
 V39_P5_MANIFEST_SHA256:hash,V39_P5_RELEASE_SHA256:hash,V39_P5_RIGHTS_SHA256:hash,V39_P5_PROVIDER_CONTRACT_SHA256:hash,
 P5_SOURCE_CHILD_EXPECTED_QUERY_DIGEST:hash,P5_SOURCE_BATCH_RUN_DAY_INDEX:"1",P6_PRIVATE_DAY_INDEX_REVISION:"1",P6_PRIVATE_DAY_INDEX_SHA256:hash,
 P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify({
 independentStudyTrustPinsApproved:true,expectedReaderSessionLogin:reader,reviewedCodeSha:code,manifestSha256:hash,calendarSha256:hash,
 releaseSha256:hash,rightsSha256:hash,dayReviewerFingerprintSha256:fp,dayReviewerPublicKeyPem:pem,queryReviewerFingerprintSha256:fp,queryReviewerPublicKeyPem:pem})).toString("base64"),
 P6_PRIVATE_READER_DATABASE_URL:"postgresql://"+reader+":test@ep-a.us-east-2.aws.neon.tech/neondb?sslmode=require",
 V39_P5_SOURCE_DATABASE_URL:"postgresql://phase5_p5_source_login_20261108:test@ep-a-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require",
 P6_NONPAID_DAILY_POLICY_BASE64:policy.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:sha(policy)
});
test("actual same-child audit requires exact protected study policy and day-plan staleness, no provider",()=>{
 const c=admitP6PostcommitNativeAudit(env(),()=>plan);
 assert.equal(c.policy.maximumPopulationStalenessSeconds,4200);
 assert.equal(c.expectedSourceRunId,"123456");
 for(const d of [{AERODATABOX_API_KEY:"forbidden"},{V39_PHASE6_PROCESS_ARMED:"1"},
  {V39_PHASE5_SOURCE_RIGHTS_APPROVED:"0"},{P6_PRIVATE_SOURCE_TRANSPORT_INPUT:"true"},
  {P6_NONPAID_DAILY_POLICY_SHA256:"c".repeat(64)},{P6_PRIVATE_DAY_INDEX_REVISION:"1025"}])
  assert.throws(()=>admitP6PostcommitNativeAudit({...env(),...d},()=>plan));
 assert.throws(()=>admitP6PostcommitNativeAudit(env(),()=>Buffer.from("drift")));
});
test("aggregate only and actual committed run must match original child; never print private bytes",()=>{
 const c=admitP6PostcommitNativeAudit(env(),()=>plan);
 const a={status:"ACTUAL_COMMITTED_SOURCE_CANDIDATES_AWAIT_INDEPENDENT_PRE_REVIEW",runDayIndex:1,horizon:"T-6h",
 candidateAuditSha256:hash,observedMemberCount:4,candidateCount:2,censoredCount:2,classifications:{},actualDbClockUtc:"2026-11-22T00:00:00.000Z",
 privateAuditBytes:Buffer.from("PRIVATE DO NOT PRINT"),privateSourceScope:{queryDigestSha256:hash,expectedSourceGithubRunId:"123456"},
 providerCalls:0,databaseWrites:0,signedPrePacketsIssued:0,phase6PaidGo:false};
 const out=redactP6PostcommitNativeAudit(a,c);
 assert.equal(out.candidateCount,2);assert.equal(out.providerContentsPrinted,false);
 assert.ok(!JSON.stringify(out).includes("PRIVATE DO NOT PRINT"));
 assert.throws(()=>redactP6PostcommitNativeAudit({...a,privateSourceScope:{...a.privateSourceScope,expectedSourceGithubRunId:"123457"}},c));
});

test("original feature compiler requires scoped approval within existing protected policy, disabled by default",()=>{
 const a=admitP6PostcommitNativeAudit(env(),()=>plan);
 assert.equal(a.nativePreFeatureReview,null);
 const p=JSON.parse(policy.toString("utf8"));
 const feature={approved:true,externalContentUseReviewSha256:"c".repeat(64),rightsSha256:hash};
 const withFeature=v=>{const b=Buffer.from(JSON.stringify({...p,nativePreFeatureReview:v}));return {...env(),
  P6_NONPAID_DAILY_POLICY_BASE64:b.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:sha(b)}};
 assert.deepEqual(admitP6PostcommitNativeAudit(withFeature(feature),()=>plan).nativePreFeatureReview,feature);
 for(const bad of [{...feature,approved:false},{...feature,rightsSha256:"d".repeat(64)},{...feature,externalContentUseReviewSha256:"bad"}])
  assert.throws(()=>admitP6PostcommitNativeAudit(withFeature(bad),()=>plan),/FEATURE_REVIEW_POLICY_OR_RIGHTS_DRIFT/);
});
test("feature readback is not called without approved purpose; mismatched private handoff fails before SQL",async()=>{
 const c=admitP6PostcommitNativeAudit(env(),()=>plan);let connections=0;
 const pool={connect:async()=>{connections++;throw Error("unexpected connection");}};
 assert.equal(await reviewP6PostcommitNativeFeatures(pool,{},null,c),null);
 await assert.rejects(()=>reviewP6PostcommitNativeFeatures(pool,{},null,{...c,nativePreFeatureReview:{approved:true,
  rightsSha256:hash,externalContentUseReviewSha256:"c".repeat(64)}}),/EXACT_FEATURE_REVIEW_HANDOFF_REQUIRED/);
 assert.equal(connections,0);
});


import {admitP6NativeLaterRuntime,planP6NativeLaterAppendScope,p6NativeLaterReadbackDiagnostics,selectP6ConditionalT24ReviewPage,admitP6ConditionalT24Reviewer,selectP6ConditionalLaterPage,planP6ConditionalLaterAppendScope,inspectP6ConditionalLaterAppendScope,admitP6ConditionalLaterReviewer,p6PreflightConditionalReadiness,requireP6ConditionalPreflightClock} from "../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs";
function runtimeFixture(){
 const dayKey=generateKeyPairSync("ed25519"),queryKey=generateKeyPairSync("ed25519"),laterKey=generateKeyPairSync("ed25519"),custodyKey=generateKeyPairSync("ed25519");
 const fp=k=>sha(k.publicKey.export({type:"spki",format:"der"})),pem=k=>k.publicKey.export({type:"spki",format:"pem"}).toString(),
  priv=k=>Buffer.from(k.privateKey.export({type:"pkcs8",format:"pem"})).toString("base64");
 const base=env(),t=JSON.parse(Buffer.from(base.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64,"base64").toString());
 Object.assign(t,{dayReviewerFingerprintSha256:fp(dayKey),dayReviewerPublicKeyPem:pem(dayKey),
  queryReviewerFingerprintSha256:fp(queryKey),queryReviewerPublicKeyPem:pem(queryKey)});
 const p=JSON.parse(policy.toString()),from="2026-11-20T00:00:00.000Z",until="2026-11-25T00:00:00.000Z";
 p.frameSha256=hash;p.configSha256=hash;
 p.nativePreFeatureReview={approved:true,rightsSha256:hash,externalContentUseReviewSha256:hash};
 p.nativeLaterReview={approved:true,privatePublicationApproved:true,expectedPublisherSessionLogin:"phase6_private_publisher_login_ci_native",
  laterReviewerFingerprintSha256:fp(laterKey),frameSha256:hash,configSha256:hash,builderSha256:hash,runAndRetentionEvidenceSha256:hash,
  validFromUtc:from,validUntilUtc:until,maximumPrivateRetentionHours:72,
  selectedTConfig:{verifiedProviderNativeSchedule:true,milestone:"departure.scheduledTime.utc",version:"v1",artifactHash:hash},
  t24Custody:{independentT24CustodyTrustApproved:true,policySha256:hash,reviewerFingerprintSha256:fp(custodyKey),reviewerPublicKeyPem:pem(custodyKey),
   maximumRetentionHours:48,policyValidFromUtc:from,policyValidUntilUtc:until},
  dayAppendPolicy:{schema:"v39.phase6.delegated-later-day-append-review-policy.v1",delegatedAutomatedLaterDayAppendApproved:true,
   approvedCodeSha:code,manifestSha256:hash,calendarSha256:hash,releaseSha256:hash,rightsSha256:hash,
   laterReviewerFingerprintSha256:fp(laterKey),dayReviewerFingerprintSha256:fp(dayKey),queryReviewerFingerprintSha256:fp(queryKey),
   maximumIndexRevision:1024,validFromUtc:from,validUntilUtc:until}};
 const withPolicy=(p2=p)=>{
  const b=Buffer.from(JSON.stringify(p2));return {...base,P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:Buffer.from(JSON.stringify(t)).toString("base64"),
   P6_NONPAID_DAILY_POLICY_BASE64:b.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:sha(b),
   P6_NATIVE_LATER_RUNTIME_ENABLED:"1",P6_NATIVE_LATER_RUNTIME_APPROVED:"1",
   P6_PRIVATE_PUBLISHER_DATABASE_URL:"postgresql://phase6_private_publisher_login_ci_native:test@ep-a.us-east-2.aws.neon.tech/neondb?sslmode=require",
   P5_V39_PRE_DATABASE_URL:"postgresql://phase5_p30_pre_login_20261107:test@ep-a-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require",
   P6_PRIVATE_LATER_REVIEWER_KEY_BASE64:priv(laterKey),P6_PRIVATE_DAY_REVIEWER_KEY_BASE64:priv(dayKey)};
 };
 return {p,withPolicy};
}
test("runtime requires independently approved publication policy, distinct pinned keys and existing direct publisher endpoint",()=>{
 const f=runtimeFixture(),e=f.withPolicy(),x=admitP6NativeLaterRuntime(e,()=>plan);
 assert.equal(x.auditEnv.P5_V39_PRE_DATABASE_URL,undefined);
 assert.equal(x.auditEnv.P6_PRIVATE_PUBLISHER_DATABASE_URL,undefined);
 assert.equal(x.auditEnv.P6_PRIVATE_LATER_REVIEWER_KEY_BASE64,undefined);
 assert.equal(x.appendApproval.expectedPolicySha256,sha(Buffer.from(JSON.stringify(f.p.nativeLaterReview.dayAppendPolicy))));
 for(const d of [{P6_NATIVE_LATER_RUNTIME_ENABLED:"0"},{P6_NATIVE_LATER_RUNTIME_APPROVED:"0"},
  {AERODATABOX_API_KEY:"no"},{P6_PRIVATE_PUBLISHER_DATABASE_URL:e.P6_PRIVATE_PUBLISHER_DATABASE_URL.replace("ep-a.","ep-a-pooler.")},
  {P5_V39_PRE_DATABASE_URL:e.P5_V39_PRE_DATABASE_URL.replace("ep-a-pooler.","ep-other-pooler.")},
  {P6_PRIVATE_LATER_REVIEWER_KEY_BASE64:e.P6_PRIVATE_DAY_REVIEWER_KEY_BASE64}])
  assert.throws(()=>admitP6NativeLaterRuntime({...e,...d},()=>plan));
 assert.throws(()=>admitP6NativeLaterRuntime(f.withPolicy({...f.p,nativeLaterReview:{...f.p.nativeLaterReview,privatePublicationApproved:false}}),()=>plan));
});
test("later append takes original signed-source evidence and next shard; does not extend retention or strand existing route",()=>{
 const f=runtimeFixture(),x=admitP6NativeLaterRuntime(f.withPolicy(),()=>plan),now="2026-11-22T00:00:00.000Z";
 const src={lane:"SOURCE",fileSha256:hash,filePath:"data-collection/phase5/frozen/source_ci_original.json",
  reviewEvidenceSha256:"c".repeat(64),hardLatestUtc:"2026-11-22T01:00:00.000Z",shardIndex:1};
 const handoff={privateOriginalDossier:{runDayIndex:1,manifestSha256:hash,sourceDayRegistrySha256:hash,sourceAuditSha256:"d".repeat(64),
  entries:[{source:{expectedReviewedReleaseSha256:hash,expectedReviewedSourceRightsSha256:hash}}]},
  privateSourceRegistryPath:src.filePath,privateOriginalDossierSha256:hash};
 const current={day:{wire:{review:{retentionNotAfterUtc:"2026-11-23T00:00:00.000Z",validUntilUtc:"2026-11-22T12:00:00.000Z"}}},
  index:{redactedSummary:{runDayIndex:1,observedDbClockUtc:now},privateParsedIndex:{runDayIndex:1,manifestSha256:hash,revision:2,
   entries:[src,{lane:"LATER_PRE",shardIndex:3,hardLatestUtc:"2026-11-22T02:00:00.000Z"}]}}};
 const planned=planP6NativeLaterAppendScope(handoff,current,x,1);
 assert.equal(planned.scope.shardIndex,4);assert.equal(planned.expectedSourceReviewEvidenceSha256,src.reviewEvidenceSha256);
 assert.equal(planned.scope.retentionNotAfterUtc,"2026-11-23T00:00:00.000Z");
 assert.equal(planned.scope.reviewValidUntilUtc,"2026-11-22T12:00:00.000Z");
 assert.match(planned.scope.proposedLaterRegistryFilePath,/later_[a-f0-9]{64}\.json$/);
 current.index.privateParsedIndex.entries[1].hardLatestUtc="2026-11-22T13:00:00.000Z";
 assert.equal(planP6NativeLaterAppendScope(handoff,current,x,1),null);
 assert.throws(()=>planP6NativeLaterAppendScope({...handoff,privateSourceRegistryPath:"unrelated"},current,x,1),/ORIGINAL_SOURCE_NOT_CURRENTLY_INDEXED/);
});

test("separate disarmed readiness admission never accepts the actor confirmation for actual committed read",()=>{
 const f=runtimeFixture(),e={...f.withPolicy(),V39_P5_CHILD_CONFIRM:"ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER",P6_NATIVE_LATER_RUNTIME_ENABLED:"0",P6_STORED_SOURCE_NATIVE_AUDIT_ENABLED:"0",P6_PRIVATE_DAY_INDEX_SHA256:"",P6_PRIVATE_DAY_INDEX_REVISION:""};
 assert.equal(admitP6NativeLaterRuntime(e,()=>plan,"actor-preflight").c.actorPreflightOnly,true);
 assert.throws(()=>admitP6NativeLaterRuntime(e,()=>plan));
 assert.throws(()=>admitP6NativeLaterRuntime({...e,AERODATABOX_API_KEY:"no"},()=>plan,"actor-preflight"));
 assert.throws(()=>admitP6NativeLaterRuntime(f.withPolicy(),()=>plan,"actor-preflight"));
});

test("same-child later PRE reports count-only funnel and lead sensitivity even when no packet is produced",()=>{
 const a={observedMemberCount:10,candidateCount:0,censoredCount:10,
  classifications:{CENSORED_NO_PROSPECTIVE_PRE_LEAD:10,privateIdentity:"SECRET"},
  sourceTimingDiagnostics:{timingOnlyCountsByReviewLeadSeconds:[{leadSeconds:900,eligible:0},{leadSeconds:600,eligible:7},{leadSeconds:300,eligible:10}]},
  privateAuditBytes:"SECRET"};
 const x=p6NativeLaterReadbackDiagnostics(a,{reviewEntryCount:0,horizon:"T-6h"},null,true);
 assert.equal(x.sourceAuditOnlyReason,"NO_ELIGIBLE_NATIVE_CANDIDATES");
 assert.equal(x.classifications.CENSORED_NO_PROSPECTIVE_PRE_LEAD,10);
 assert.deepEqual(x.timingSensitivityOnly.map(y=>y.eligible),[0,7,10]);
 assert.equal(x.policyChanged,false);
 assert.equal(x.conditionalPublicationStatus,"NOT_MEASURED");
 const separate=p6NativeLaterReadbackDiagnostics({...a,conditionalSourceReview:{
  stage14MatchedMembershipCount:4,featureReview:{featureDraftCount:3},privateIdentity:"SECRET"
 }},{reviewEntryCount:0,horizon:"T-6h"},null,true);
 assert.equal(separate.sourceAuditOnlyReason,"NO_ELIGIBLE_NATIVE_CANDIDATES");
 assert.equal(separate.conditionalMatchedMembershipCount,4);
 assert.equal(separate.conditionalFeatureDraftCount,3);
 assert.equal(separate.conditionalPublicationStatus,"CONDITIONAL_DRAFTS_AWAIT_INDEPENDENT_PERMIT_REVIEW_AND_REGISTRY");
 assert.equal(separate.conditionalRegistryPublicationAttempted,false);
 assert(!JSON.stringify(separate).includes("SECRET"));
 assert.equal(p6NativeLaterReadbackDiagnostics({...a,conditionalSourceReview:{featureReview:{featureDraftCount:0}}},{reviewEntryCount:0},null,true).conditionalPublicationStatus,"NO_CONDITIONAL_FEATURE_DRAFTS");
 assert(!JSON.stringify(x).includes("SECRET"));
 assert.equal(p6NativeLaterReadbackDiagnostics({observedMemberCount:0,candidateCount:0},{reviewEntryCount:0},null,true).sourceAuditOnlyReason,"NO_OBSERVED_MEMBERS");
 assert.equal(p6NativeLaterReadbackDiagnostics({observedMemberCount:4,candidateCount:2},{reviewEntryCount:0},null,true).sourceAuditOnlyReason,"NO_PENDING_REVIEW_ENTRIES");
 assert.equal(p6NativeLaterReadbackDiagnostics({observedMemberCount:4,candidateCount:2},{reviewEntryCount:2},{matchedCount:0},true).sourceAuditOnlyReason,"NO_MATCHED_NATIVE_FEATURES");
});

test("T050 selects still-live unindexed conditional T24 independently of native count",()=>{
 const ids=[0,1,2,3].map(i=>"leg:g5a:"+String(i+1).repeat(64)),now="2035-11-25T05:00:00.000Z";
 const actual={privateConditionalSourceScope:{minimumReviewLeadSeconds:900,source:{horizon:"T-24h",runDayIndex:2}},privateConditionalSourceReview:{
  privateFeatureDrafts:ids.map(flightInstanceId=>({flightInstanceId})),memberReview:{privateReviewProposals:ids.map((flightInstanceId,i)=>({flightInstanceId,predictionCutoffUtc:["2035-11-25T05:25:00.000Z","2035-11-25T05:15:00.000Z","2035-11-25T05:30:00.000Z","2035-11-25T08:01:00.000Z"][i]}))}}};
 const current={status:"CURRENT_PRIVATE_T24_REGISTRY_SET_NO_GO",runDayIndex:2,observedDbClockUtc:now,privateExistingFlightIds:new Set([ids[2]])};
 assert.deepEqual(selectP6ConditionalT24ReviewPage(actual,current),[ids[0]]);
 const planningReview={...actual.privateConditionalSourceReview,privateFeatureDrafts:[],
  report:{status:"CONDITIONAL_SERVICE_CANDIDATES_FOR_SEPARATE_REVIEW_ONLY",predictionTimingReviewed:true},
  memberReview:{stage14MatchedMembershipCount:ids.length,privateReviewProposals:actual.privateConditionalSourceReview.memberReview.privateReviewProposals.map(p=>({...p,forecastReferenceEvidence:"CURRENT_SOURCE_SCHEDULE"}))},
  conditionalFeatureReview:{status:"CONDITIONAL_T24_PLANNING_IDENTITIES_NO_FEATURE_DRAFTS",predictionTimingReviewed:true,actualPreIssued:false,providerCalls:0,databaseWrites:0,featureCompilationScope:"PLANNING_IDENTITY_ONLY_FULL_ORIGINAL_SCREEN",planningIdentityCount:ids.length,featureDraftCount:0}};
 assert.deepEqual(selectP6ConditionalT24ReviewPage({...actual,privateConditionalSourceReview:planningReview},current),[ids[0]]);
 assert.deepEqual(selectP6ConditionalT24ReviewPage({...actual,privateConditionalSourceReview:planningReview},current,new Set([ids[0]])),[]);
 for(const bad of [{...planningReview,privateFeatureDrafts:[{flightInstanceId:ids[0]}]},{...planningReview,conditionalFeatureReview:{...planningReview.conditionalFeatureReview,planningIdentityCount:1}},{...planningReview,report:{...planningReview.report,predictionTimingReviewed:false}}])
  assert.throws(()=>selectP6ConditionalT24ReviewPage({...actual,privateConditionalSourceReview:bad},current),/CONDITIONAL_T24_PAGE_SCOPE/);
 assert.deepEqual(selectP6ConditionalT24ReviewPage(actual,current,new Set([ids[0]])),[]);
 assert.throws(()=>selectP6ConditionalT24ReviewPage(actual,current,[]),/CONDITIONAL_T24_PAGE_SCOPE/);
 assert.deepEqual(selectP6ConditionalT24ReviewPage(actual,{...current,privateExistingFlightIds:new Set([ids[0],ids[2]])}),[]);
 assert.throws(()=>selectP6ConditionalT24ReviewPage(actual,{...current,runDayIndex:3}),/CONDITIONAL_T24_PAGE_SCOPE/);
 assert.throws(()=>selectP6ConditionalT24ReviewPage({...actual,privateConditionalSourceReview:{...actual.privateConditionalSourceReview,privateFeatureDrafts:[{flightInstanceId:ids[0]},{flightInstanceId:ids[0]}]}},current),/CONDITIONAL_T24_PAGE_SCOPE/);
});

test("T051 pre-SOURCE conditional T24 readiness requires an explicit distinct public verifier and scoped delegation",()=>{
 const f=runtimeFixture(),native=admitP6NativeLaterRuntime(f.withPolicy(),()=>plan),t=native.c.trust;
 assert.equal(admitP6ConditionalT24Reviewer({},f.p,t),null);
 const key=generateKeyPairSync("ed25519"),fp=sha(key.publicKey.export({type:"spki",format:"der"})),proof=sha(Buffer.from("synthetic separate proof"));
 const scope={protocolSha256:sha(Buffer.from("protocol")),externalContentUseReviewSha256:sha(Buffer.from("conditional content"))};
 const p={...f.p,conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:t.rightsSha256,...scope},
  conditionalT24PermitReview:{schema:"v39.phase5.conditional-t24-permit-review-delegation.v1",approved:true,...scope,reviewerFingerprintSha256:fp,
   reportedScheduleSemanticsSha256:hash,validFromUtc:f.p.nativeLaterReview.validFromUtc,validUntilUtc:f.p.nativeLaterReview.validUntilUtc},
  nativeLaterReview:{...f.p.nativeLaterReview,conditionalT24Scope:scope,nativeT24ReviewApproved:true,independentT24WitnessProtocolReviewed:true,
   reviewedWitnessOnlyRole:"phase5_fids_t24_witness_prod_20261107",selectedTConfig:{...f.p.nativeLaterReview.selectedTConfig,semanticsEvidenceSha256:hash}}};
 const e={P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:fp,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:Buffer.from(key.publicKey.export({type:"spki",format:"pem"})).toString("base64"),P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:proof};
 assert.deepEqual(admitP6ConditionalT24Reviewer(e,p,t).scope,scope);
 assert.throws(()=>admitP6ConditionalT24Reviewer({...e,P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:""},p,t),/NOT_READY/);
 assert.throws(()=>admitP6ConditionalT24Reviewer({...e,P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:fp},p,t),/NOT_READY/);
 assert.throws(()=>admitP6ConditionalT24Reviewer(e,{...p,conditionalT24PermitReview:undefined},t),/NOT_READY/);
});

test("T059 actual protected SOURCE workflow projects conditional public verifier into both nonpaid runtime steps only",()=>{
 const workflow=readWorkflowFile(new URL("../.github/workflows/phase5-one-signed-day-source-child-dispatch.yml",import.meta.url),"utf8");
 const step=name=>{
  const start=workflow.indexOf("      - name: "+name+"\n");
  assert.ok(start>=0,"missing workflow step "+name);
  const end=workflow.indexOf("\n      - name:",start+1);
  return workflow.slice(start,end<0?undefined:end);
 };
 const keys=["P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256","P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64"];
 for(const name of ["Validate native PRE publication readiness before PRE work (NONPAID)","Review and publish later PRE using existing private registry (NONPAID, separately approved)"]){
  const s=step(name);
  for(const k of keys)assert.ok(s.includes("          "+k+": ${{ secrets."+k+" }}"),name+" missing "+k);
  assert.match(s,/AERODATABOX_API_KEY: ''/);
  assert.match(s,/V39_PHASE6_PROCESS_ARMED: '0'/);
  assert.doesNotMatch(s,/P6_PHASE7_PRE_(?:LANE_EVIDENCE_AUTHORITY|PROOF_REVIEWER)_PRIVATE_KEY_BASE64:/);
 }
 const paid=step("Authenticate real private PG16 signed index and query, then ORIGINAL one-physical-GET child");
 for(const k of keys)assert.ok(!paid.includes(k+":"));
 assert.doesNotMatch(paid,/P6_PHASE7_PRE_(?:LANE_EVIDENCE_AUTHORITY|PROOF_REVIEWER)_PRIVATE_KEY_BASE64:|P6_PRIVATE_PUBLISHER_DATABASE_URL:/);
 assert.match(paid,/success\(\) && inputs\.confirm == 'ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET'/);
});

test("T069 conditional later uses separate day policy and exact current member denominator, native path preserved",()=>{
 const f=runtimeFixture(),x=admitP6NativeLaterRuntime(f.withPolicy(),()=>plan),v=f.p.nativeLaterReview,trust=x.c.trust;
 const k=generateKeyPairSync("ed25519"),fp=sha(k.publicKey.export({type:"spki",format:"der"})),pf=sha(Buffer.from("other proof"));
 const cs={protocolSha256:"1".repeat(64),externalContentUseReviewSha256:"2".repeat(64)};
 const p={...f.p,conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:trust.rightsSha256,...cs},
  conditionalLaterPermitReview:{schema:"v39.phase5.conditional-later-permit-review-delegation.v1",approved:true,...cs,reviewerFingerprintSha256:fp,reportedScheduleSemanticsSha256:hash,validFromUtc:v.validFromUtc,validUntilUtc:v.validUntilUtc,standaloneNoT24ProtocolSha256:null},
  nativeLaterReview:{...v,selectedTConfig:{...v.selectedTConfig,semanticsEvidenceSha256:hash},conditionalLaterDayAppendPolicy:{...v.dayAppendPolicy,conditionalLaterPreScope:cs}}};
 const env={P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1",P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_FINGERPRINT_SHA256:fp,
  P6_PHASE7_PRE_LANE_EVIDENCE_AUTHORITY_PUBLIC_KEY_BASE64:Buffer.from(k.publicKey.export({type:"spki",format:"pem"})).toString("base64"),P6_PHASE7_PRE_PROOF_REVIEWER_FINGERPRINT_SHA256:pf};
 assert.equal(admitP6ConditionalLaterReviewer({},p,trust),null);
 const reviewer=admitP6ConditionalLaterReviewer(env,p,trust);
 assert.deepEqual(reviewer.scope,cs);
 const standaloneProtocol="4".repeat(64),standaloneScope={...cs,independentlyApprovedStandaloneProtocolSha256:standaloneProtocol};
 const standalonePolicy={...p,conditionalLaterPermitReview:{...p.conditionalLaterPermitReview,standaloneNoT24ProtocolSha256:standaloneProtocol},
  nativeLaterReview:{...p.nativeLaterReview,t24Custody:undefined,nativeT24ReviewApproved:false,independentT24WitnessProtocolReviewed:false,
   reviewedWitnessOnlyRole:undefined,conditionalLaterDayAppendPolicy:{...v.dayAppendPolicy,conditionalLaterPreScope:standaloneScope}}};
 const standaloneEnv={...f.withPolicy(standalonePolicy),...env,P6_CONDITIONAL_LATER_METADATA_READ_ENABLED:"1"};
 const standaloneAdmission=admitP6NativeLaterRuntime(standaloneEnv,()=>plan);
 assert.equal(standaloneAdmission.custody,undefined);
 assert.deepEqual(standaloneAdmission.conditionalLaterReviewer.scope,standaloneScope);
 // An invalid unrelated T24 publisher delegation cannot block the
 // authenticated nonpaid later-source route. Generic preflight and
 // witnessed-only admission retain their existing fail-closed behavior.
 const unrelatedT24={...standalonePolicy,conditionalT24PermitReview:{approved:false}};
 const unrelatedEnv={...f.withPolicy(unrelatedT24),...env};
 assert.throws(()=>admitP6NativeLaterRuntime(unrelatedEnv,()=>plan),/CONDITIONAL_T24_DELEGATION_WITHOUT_REGISTRY_SCOPE/);
 const deferred=admitP6NativeLaterRuntime(unrelatedEnv,()=>plan,"committed",true);
 assert.equal(deferred.conditionalT24Reviewer,null);
 assert.equal(deferred.conditionalT24ReviewerDeferred,true);
 assert.deepEqual(deferred.conditionalLaterReviewer.scope,standaloneScope);
 const actorOnlyControls={V39_P5_CHILD_CONFIRM:"ONLY_PRE_INDEPENDENT_ACTOR_PREFLIGHT_NO_PROVIDER",P6_NATIVE_LATER_RUNTIME_ENABLED:"0",
  P6_STORED_SOURCE_NATIVE_AUDIT_ENABLED:"0",P6_PRIVATE_DAY_INDEX_SHA256:"",P6_PRIVATE_DAY_INDEX_REVISION:""};
 const preflightDeferred=admitP6NativeLaterRuntime({...unrelatedEnv,...actorOnlyControls},()=>plan,"actor-preflight");
 assert.equal(preflightDeferred.conditionalT24Reviewer,null);
 assert.equal(preflightDeferred.conditionalT24ReviewerDeferred,true);
 const expiredCustody={...f.p.nativeLaterReview.t24Custody,policyValidFromUtc:"2026-11-20T00:00:00.000Z",policyValidUntilUtc:"2026-11-21T00:00:00.000Z"};
 const expiredCustodyPolicy={...standalonePolicy,nativeLaterReview:{...standalonePolicy.nativeLaterReview,t24Custody:expiredCustody}};
 const expiredCustodyAdmission=admitP6NativeLaterRuntime({...f.withPolicy(expiredCustodyPolicy),...env,...actorOnlyControls},()=>plan,"actor-preflight");
 assert.equal(expiredCustodyAdmission.conditionalT24ReviewerDeferred,true);
 assert.equal(expiredCustodyAdmission.custody.policyValidUntilUtc,"2026-11-21T00:00:00.000Z");
 const witnessedEnv={...f.withPolicy({...p,conditionalT24PermitReview:{approved:false}}),...env};
 assert.throws(()=>admitP6NativeLaterRuntime(witnessedEnv,()=>plan,"committed",true),/CONDITIONAL_T24_DELEGATION_WITHOUT_REGISTRY_SCOPE/);
 assert.throws(()=>admitP6NativeLaterRuntime(unrelatedEnv,()=>plan,"committed"),/CONDITIONAL_T24_DELEGATION_WITHOUT_REGISTRY_SCOPE/);
 assert.throws(()=>admitP6NativeLaterRuntime(f.withPolicy({...standalonePolicy,conditionalLaterPermitReview:{...standalonePolicy.conditionalLaterPermitReview,standaloneNoT24ProtocolSha256:null}}),()=>plan),/PINNED_DELEGATION_CUSTODY_OR_PUBLICATION_POLICY_DRIFT/);
 assert.throws(()=>admitP6ConditionalLaterReviewer(env,{...p,nativeLaterReview:{...p.nativeLaterReview,dayAppendPolicy:{...v.dayAppendPolicy,conditionalLaterPreScope:cs}}},trust),/NOT_READY/);
 assert.throws(()=>admitP6ConditionalLaterReviewer(env,{...p,conditionalLaterPermitReview:{...p.conditionalLaterPermitReview,standaloneNoT24ProtocolSha256:"3".repeat(64)}},trust),/NOT_READY/);
 const ids=[1,2,3,4,5].map(i=>"leg:g5a:"+String(i).repeat(64)),clock="2026-11-22T05:00:00.000Z",
  sourcePath="data-collection/phase5/frozen/source_ci_original.json",raw=Buffer.from(JSON.stringify({entries:[{expectedQueryDigestSha256:hash}]})),
  reg=Buffer.from(JSON.stringify({entries:[{expectedFlightInstanceId:ids[1],expectedHorizon:"T-6h"},{expectedFlightInstanceId:ids[0],expectedHorizon:"T-90m"}]}));
 const scope={minimumReviewLeadSeconds:900,source:{horizon:"T-6h",runDayIndex:1,manifestSha256:hash,queryDigestSha256:hash}},actual={privateConditionalSourceScope:scope,
  privateConditionalSourceReview:{privateFeatureDrafts:ids.map(flightInstanceId=>({flightInstanceId})),
  memberReview:{privateReviewProposals:ids.map((flightInstanceId,i)=>({flightInstanceId,predictionCutoffUtc:["2026-11-22T05:25:00.000Z","2026-11-22T05:30:00.000Z","2026-11-22T05:15:00.000Z","2026-11-22T08:01:00.000Z","2026-11-22T05:40:00.000Z"][i]}))}}};
 const source={lane:"SOURCE",fileSha256:sha(raw),filePath:sourcePath,reviewEvidenceSha256:hash,hardLatestUtc:"2026-11-22T06:00:00.000Z",shardIndex:1};
 const later={lane:"LATER_PRE",filePath:"later",fileSha256:sha(reg),shardIndex:3,hardLatestUtc:"2026-11-22T06:10:00.000Z"};
 const current={day:{wire:{review:{retentionNotAfterUtc:"2026-11-23T00:00:00.000Z",validUntilUtc:"2026-11-22T12:00:00.000Z"}}},
  index:{redactedSummary:{runDayIndex:1,observedDbClockUtc:clock},privateParsedIndex:{runDayIndex:1,manifestSha256:hash,revision:2,entries:[source,later]},
   getFrozen:path=>path===sourcePath?raw:reg}};
 assert.deepEqual(selectP6ConditionalLaterPage(actual,current,new Set([ids[4]])),[ids[0]]);
 // Actual identity inventory intentionally carries no feature drafts.
 // Original T24 timing must still be independently reviewed; the changed
 // reported schedule must not screen out these prospective identities.
 const planningReview={report:{status:"CONDITIONAL_SERVICE_IDENTITY_INVENTORY_NOT_PRE_ELIGIBLE",predictionTimingReviewed:false},
  privateFeatureDrafts:[],memberReview:{stage14MatchedMembershipCount:ids.length,
   privateReviewProposals:actual.privateConditionalSourceReview.memberReview.privateReviewProposals.map(m=>({...m,forecastReferenceEvidence:"PENDING_T24_REVIEW"}))},
  conditionalFeatureReview:{status:"CONDITIONAL_PLANNING_IDENTITIES_NO_FEATURE_DRAFTS",predictionTimingReviewed:false,actualPreIssued:false,
   providerCalls:0,databaseWrites:0,featureCompilationScope:"PLANNING_IDENTITY_ONLY_FULL_ORIGINAL_SCREEN",featureDraftCount:0,planningIdentityCount:ids.length}};
 const planning={...actual,privateConditionalSourceReview:planningReview};
 assert.deepEqual(selectP6ConditionalLaterPage(planning,current,new Set([ids[4]])),[ids[2],ids[0],ids[3]]);
 for(const altered of [{...planningReview,privateFeatureDrafts:[{flightInstanceId:ids[0]}]},
  {...planningReview,conditionalFeatureReview:{...planningReview.conditionalFeatureReview,planningIdentityCount:1}},
  {...planningReview,report:{...planningReview.report,predictionTimingReviewed:true}},
  {...planningReview,conditionalFeatureReview:{...planningReview.conditionalFeatureReview,actualPreIssued:true}}])
  assert.throws(()=>selectP6ConditionalLaterPage({...planning,privateConditionalSourceReview:altered},current),/CONDITIONAL_LATER_PAGE_SCOPE/);
 const diag=p6NativeLaterReadbackDiagnostics({conditionalSourceReview:{featureReview:planningReview.conditionalFeatureReview,predictionTimingReviewed:false}},{reviewEntryCount:0},null,true);
 assert.equal(diag.conditionalPlanningIdentityCount,ids.length);
 assert.equal(diag.conditionalPublicationStatus,"CONDITIONAL_IDENTITIES_AWAIT_AUTHENTIC_T24_TIMING_REVIEW");
 const handoff={privateOriginalDossier:{runDayIndex:1,horizon:"T-6h",manifestSha256:hash,sourceDayRegistrySha256:sha(raw),entries:[]},privateSourceRegistryPath:sourcePath,privateSourceRegistryBytes:raw};
 const planned=planP6ConditionalLaterAppendScope(handoff,scope,current,{...x,conditionalLaterReviewer:reviewer},1,"2026-11-22T09:00:00.000Z");
 assert.equal(planned.scope.shardIndex,4);assert.equal(planned.scope.retentionNotAfterUtc,"2026-11-22T09:00:00.000Z");
 assert.equal(planP6ConditionalLaterAppendScope(handoff,scope,current,{...x,conditionalLaterReviewer:reviewer},1,"2026-11-22T06:00:00.000Z"),null);
 const inspect=expiry=>inspectP6ConditionalLaterAppendScope(handoff,scope,current,{...x,conditionalLaterReviewer:reviewer},1,expiry);
 assert.deepEqual(inspect("2026-11-22T06:00:00.000Z"),{staticBlock:"FIXED_EXISTING_ROUTE_WINDOW_CONFLICT",currentBlock:"FIXED_EXISTING_ROUTE_WINDOW_CONFLICT",plan:null});
 assert.equal(inspect(clock).staticBlock,"SOURCE_EXPIRED");
 assert.equal(inspect("2026-11-22T09:00:00.000Z").staticBlock,null);
 assert.equal(inspect("2026-11-22T09:00:00.000Z").plan.scope.shardIndex,4);
 const shortRolling=inspectP6ConditionalLaterAppendScope(handoff,scope,current,{...x,v:{...x.v,maximumPrivateRetentionHours:1},conditionalLaterReviewer:reviewer},1,"2026-11-22T09:00:00.000Z");
 assert.deepEqual(shortRolling,{staticBlock:null,currentBlock:"ROLLING_RETENTION_WINDOW_CONFLICT",plan:null});
 assert.throws(()=>planP6ConditionalLaterAppendScope({...handoff,privateSourceRegistryBytes:Buffer.from("changed")},scope,current,{...x,conditionalLaterReviewer:reviewer},1,"2026-11-22T09:00:00.000Z"),/SOURCE_REGISTRY_DRIFT/);
});

test("T079 preflight distinguishes native-only, future, current witnessed-only and expired conditional policy, never claims actual PRE",()=>{
 const now="2026-11-26T23:30:00.000Z",v={validFromUtc:"2026-11-26T23:00:00.000Z",validUntilUtc:"2026-11-27T04:00:00.000Z",scope:{protocolSha256:"PRIVATE_NOT_PRINTED"}};
 const n=p6PreflightConditionalReadiness({c:{policy:{}}},now);
 assert.equal(n.conditionalFeatureReview,"NOT_CONFIGURED");
 assert.equal(n.conditionalLater,"NOT_ADMITTED");assert.equal(n.conditionalLaterMetadataTransport,"DISABLED");
 const x={c:{policy:{conditionalPreFeatureReview:{}}},conditionalT24Reviewer:{...v,validFromUtc:"2026-11-27T00:00:00.000Z"},conditionalLaterReviewer:v};
 const result=p6PreflightConditionalReadiness(x,now);
 assert.equal(result.conditionalFeatureReview,"APPROVED_POLICY_PRESENT");
 assert.equal(result.conditionalT24,"NOT_YET_EFFECTIVE");assert.equal(result.conditionalLater,"CURRENT_POLICY_ADMITTED");
 assert.equal(result.standaloneNoT24,"WITNESS_REQUIRED");assert.equal(result.conditionalLaterMetadataTransport,"ADMITTED");
 for(const k of ["actualConditionalSourceReadVerified","actualConditionalPermitIssued","actualConditionalPreCommitVerified","trainingEligibilityCertified"])assert.equal(result[k],false);
 assert.doesNotMatch(JSON.stringify(result),/PRIVATE_NOT_PRINTED/);
 assert.equal(p6PreflightConditionalReadiness({...x,conditionalLaterReviewer:{...v,scope:{independentlyApprovedStandaloneProtocolSha256:"PRIVATE_NOT_PRINTED"}}},now).standaloneNoT24,"SEPARATE_POLICY_ADMITTED");
 assert.equal(p6PreflightConditionalReadiness(x,v.validUntilUtc).conditionalLater,"EXPIRED");
 assert.throws(()=>p6PreflightConditionalReadiness(x,"bad"),/PREFLIGHT_CLOCK/);
});

test("F026 conditional day must have all admitted PRE preservation actors before source spend, never confuse future-only actor readiness",()=>{
 const effective="2026-11-29T02:45:00.000Z",expires="2026-12-30T00:00:00.000Z",before="2026-11-28T13:00:00.000Z",now="2026-11-30T00:00:00.000Z";
 const f={approved:true,protocolSha256:"a".repeat(64),externalContentUseReviewSha256:"b".repeat(64)};
 const scope={protocolSha256:f.protocolSha256,externalContentUseReviewSha256:f.externalContentUseReviewSha256};
 const t={scope,validFromUtc:effective,validUntilUtc:expires},l={...t,day:{validFromUtc:effective,validUntilUtc:expires}};
 const x={nativeT24PolicyTransition:{firstConditionalRunDayIndex:5,conditionalEffectiveUtc:effective},c:{selector:{runDayIndex:5},policy:{conditionalPreFeatureReview:f}},conditionalT24Reviewer:t,conditionalLaterReviewer:l,conditionalAppendApproval:{}};
 requireP6ConditionalPreflightClock(x,before,true);
 requireP6ConditionalPreflightClock(x,now,false);
 assert.throws(()=>requireP6ConditionalPreflightClock(x,before,false),/CONDITIONAL_T24_REVIEWER_CLOCK/);
 for(const patch of [{conditionalT24Reviewer:null},{conditionalLaterReviewer:null},{conditionalAppendApproval:null},{conditionalLaterReviewer:{...l,scope:{...scope,protocolSha256:"c".repeat(64)}}},{conditionalLaterReviewer:{...l,day:{...l.day,validUntilUtc:now}}},{c:{...x.c,policy:{}}}])
  assert.throws(()=>requireP6ConditionalPreflightClock({...x,...patch},now,true),/CHAIN_NOT_READY/);
 assert.throws(()=>requireP6ConditionalPreflightClock(x,expires,true),/CHAIN_NOT_READY|REVIEWER_CLOCK/);
 requireP6ConditionalPreflightClock({...x,c:{selector:{runDayIndex:4}},conditionalT24Reviewer:null,conditionalLaterReviewer:null,conditionalAppendApproval:null},before,false);
});

test("standalone no-T24 conditional later review bypasses only the T24 actor and custody prerequisites",()=>{
 const effective="2026-11-29T02:45:00.000Z",expires="2026-12-30T00:00:00.000Z",now="2026-11-30T00:00:00.000Z";
 const f={approved:true,protocolSha256:"a".repeat(64),externalContentUseReviewSha256:"b".repeat(64)};
 const standalone="c".repeat(64),scope={protocolSha256:f.protocolSha256,externalContentUseReviewSha256:f.externalContentUseReviewSha256,
  independentlyApprovedStandaloneProtocolSha256:standalone};
 const l={scope,validFromUtc:effective,validUntilUtc:expires,day:{validFromUtc:effective,validUntilUtc:expires}};
 const x={nativeT24PolicyTransition:{firstConditionalRunDayIndex:5,conditionalEffectiveUtc:effective},c:{selector:{runDayIndex:5},policy:{conditionalPreFeatureReview:f}},
  conditionalT24Reviewer:null,conditionalLaterReviewer:l,conditionalAppendApproval:{}};
 assert.doesNotThrow(()=>requireP6ConditionalPreflightClock(x,now,false));
 assert.throws(()=>requireP6ConditionalPreflightClock({...x,conditionalLaterReviewer:{...l,scope:{...scope,independentlyApprovedStandaloneProtocolSha256:f.protocolSha256}}},now,false),/CONDITIONAL_PRESERVATION_CHAIN_NOT_READY/);
 assert.throws(()=>requireP6ConditionalPreflightClock({...x,conditionalLaterReviewer:{...l,scope:{protocolSha256:f.protocolSha256,externalContentUseReviewSha256:f.externalContentUseReviewSha256}}},now,false),/CONDITIONAL_PRESERVATION_CHAIN_NOT_READY/);
 assert.throws(()=>requireP6ConditionalPreflightClock({...x,conditionalAppendApproval:null},now,false),/CONDITIONAL_PRESERVATION_CHAIN_NOT_READY/);
 assert.throws(()=>requireP6ConditionalPreflightClock({...x,conditionalLaterReviewer:{...l,validUntilUtc:now}},now,false),/CONDITIONAL_LATER_REVIEWER_CLOCK/);
 assert.doesNotThrow(()=>requireP6ConditionalPreflightClock({...x,conditionalT24Reviewer:{...l,validUntilUtc:now}},now,false));
 assert.throws(()=>requireP6ConditionalPreflightClock({...x,
  conditionalT24Reviewer:{...l,validUntilUtc:now},conditionalLaterReviewer:{...l,scope:{protocolSha256:f.protocolSha256,externalContentUseReviewSha256:f.externalContentUseReviewSha256}}},now,false),/CONDITIONAL_T24_REVIEWER_CLOCK/);
 const source=readWorkflowFile(new URL("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs",import.meta.url),"utf8"),start=source.indexOf("export async function preflightP6NativeLaterRuntime(");
 const preflight=source.slice(start,source.indexOf("\n}",start)+2);
 assert.match(preflight,/const standaloneNoT24=H\.test\(x\.conditionalLaterReviewer\?\.scope\?\.independentlyApprovedStandaloneProtocolSha256/);
 assert.match(preflight,/if\(!standaloneNoT24&&\(x\.v\.nativeT24ReviewApproved/);
 assert.match(preflight,/x\.custody&&!x\.conditionalT24ReviewerDeferred/);
 assert.match(source,/function p6T24CustodyCurrent\(custody,clock\)/);
});

// T015/F023: preserve the already implemented idle-path ordering. This
// source-order regression supplements, but is not, an actual PG16 publisher
// execution; genuine nonempty restricted publisher readback remains separate.
test("T015 existing native/conditional follow-on audits and returns idle before publisher connect or advisory lock",()=>{
 const source=readWorkflowFile(new URL("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs",import.meta.url),"utf8");
 const start=source.indexOf("export async function runP6NativeLaterRuntime(");
 assert.ok(start>=0);
 const body=source.slice(start);
 const audit=body.indexOf("const actual=await runP6PostcommitNativeAudit(x.auditEnv)");
 const routeAdmission=body.indexOf('if(x.conditionalT24ReviewerDeferred&&handoff.horizon==="T-24h")');
 const routeReviewer=body.indexOf("x.conditionalT24Reviewer=admitP6ConditionalT24Reviewer");
 assert.ok(audit>=0&&audit<routeAdmission&&routeAdmission<routeReviewer&&routeReviewer<body.indexOf("await publisher.connect()"));
 const nativeCustody=body.indexOf("const nativeCustodyReady=p6T24CustodyCurrent(x.custody,actual.observedDbClockUtc)");
 assert.ok(routeReviewer<nativeCustody&&nativeCustody<body.indexOf("await publisher.connect()"));
 const native=body.indexOf("const nativeCandidateNeeded=Boolean(");
 const t24=body.indexOf("const conditionalNeeded=Boolean(");
 const later=body.indexOf("const conditionalLaterNeeded=Boolean(");
 const noWork=body.indexOf("if(!nativeNeeded&&!conditionalNeeded&&!conditionalLaterNeeded)return {...report,sourceAuditOnly:true}");
 const connect=body.indexOf("await publisher.connect()");
 const lock=body.indexOf("SELECT pg_advisory_lock");
 assert.ok(audit>=0&&audit<native&&native<t24&&t24<later&&later<noWork&&noWork<connect&&connect<lock);
 assert.equal(body.slice(0,noWork).includes("await publisher.query("),false);
 assert.match(body.slice(native,noWork),/const nativeCandidateNeeded=Boolean\(handoff\.reviewEntryCount&&features\?\.matchedCount/);
 assert.match(body.slice(native,noWork),/const nativeNeeded=Boolean\(nativeCustodyReady&&nativeCandidateNeeded\)/);
 assert.match(body.slice(t24,noWork),/conditionalT24Scope&&conditionalT24Count/);
 assert.match(body.slice(native,t24),/conditionalT24PlanningIds\(actual.privateConditionalSourceReview\)/);
});


test("F026 native SOURCE readiness reports only known P7 failure codes and redacts arbitrary detail",async()=>{
 const {redactP6NativeLaterRuntimeFailure:report}=await import("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs");
 for(const s of ["HOLD_P7_PRE_POLICY_COMMISSION_NO_DIRECT_TABLE_OR_OTHER_FUNCTION_GRANTS","HOLD_P7_PRE_POLICY_COMMISSION_RESTRICTED_ACTUAL_WRITER","HOLD_P7_PROTECTED_PRE_RESOLVER_DISTINCT_TLS_READER","HOLD_P7_PRIVATE_REVIEW_TRANSPORT_PROTECTED_STUDY","HOLD_P6_NATIVE_LATER_RUNTIME_NOT_APPROVED_NONPAID_RUNTIME"])assert.equal(report(Error(s)),s);
 for(const s of ["HOLD_P7_UNREVIEWED_SECRET","HOLD_P7_PRE_POLICY_COMMISSION_PRE_ROLE_SCOPE raw-private-value","postgresql://private","unexpected SQL diagnostic"])assert.equal(report(Error(s)),"HOLD_P6_NATIVE_LATER_RUNTIME_REDACTED_NO_REPLAY");
});

 
test("F026 publisher lock: only confirmed prewrite 55P03 may reacquire once; all uncertain operations fail closed",async()=>{
 const {acquireP6PublisherLockBeforeWrite:acquire}=await import("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs");
 const run=async codes=>{
  let calls=0,attempts=null,error=null;
  try{attempts=await acquire(async()=>{const code=codes[calls++];if(code)throw Object.assign(Error("private detail"),{code});});}
  catch(e){error=e.code;}
  return {calls,attempts,error};
 };
 assert.deepEqual(await run([]),{calls:1,attempts:1,error:null});
 assert.deepEqual(await run(["55P03"]),{calls:2,attempts:2,error:null});
 assert.deepEqual(await run(["55P03","55P03"]),{calls:2,attempts:null,error:"55P03"});
 for(const code of ["57014","ECONNRESET","40001","23505","42501"])
  assert.deepEqual(await run([code]),{calls:1,attempts:null,error:code});
 assert.deepEqual(await run(["55P03","ECONNRESET"]),{calls:2,attempts:null,error:"ECONNRESET"});
 const source=readWorkflowFile(new URL("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs",import.meta.url),"utf8");
 const body=source.slice(source.indexOf("export async function runP6NativeLaterRuntime("));
 assert.ok(body.indexOf("report.publisherLockAcquisitionAttempts=await acquireP6PublisherLockBeforeWrite")<body.indexOf("publishP6T24PrivateRegistryOnce("));
 assert.ok(body.indexOf("report.publisherLockAcquisitionAttempts=await acquireP6PublisherLockBeforeWrite")<body.indexOf("runP6DelegatedReviewedLaterAppend("));
});

test("F026 publication diagnostics expose only fixed stage and error classes, never exception details or retry authority",async()=>{
 const {p6NativeLaterSafeFailureClass:classify}=await import("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs");
 for(const [code,expected] of [["55P03","LOCK_UNAVAILABLE"],["57014","QUERY_CANCELLED_OR_TIMEOUT"],["40P01","DEADLOCK"],["40001","SERIALIZATION_FAILURE"],["42501","INSUFFICIENT_PRIVILEGE"],["ECONNRESET","CONNECTION_RESET"]]){
  const result=classify({code,message:"PRIVATE_VALUE",stack:"PRIVATE_STACK"},"PUBLISHER_LOCK");
  assert.equal(result.failureClass,expected);
  assert.equal(result.stage,"PUBLISHER_LOCK");
  assert.equal(result.retryAuthorized,false);
  assert.equal(result.scientificAcceptanceCertified,false);
  assert.ok(!JSON.stringify(result).includes("PRIVATE"));
 }
 for(const code of ["SECRET_VALUE","__proto__","constructor",null]){
  const result=classify({code,message:"PRIVATE_VALUE"},"PRIVATE_STAGE");
  assert.equal(result.failureClass,"UNKNOWN_REDACTED");
  assert.equal(result.stage,"UNCLASSIFIED_STAGE");
  assert.ok(!JSON.stringify(result).includes("PRIVATE"));
 }
 assert.equal(classify(null,"READER_CONNECT").failureClass,"UNKNOWN_REDACTED");
});


test("T239 read-only preparation occurs before acquiring the shared publication lock, but fresh custody and all publications remain serialized",()=>{
 const source=readWorkflowFile(new URL("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs",import.meta.url),"utf8");
 const body=source.slice(source.indexOf("export async function runP6NativeLaterRuntime("));
 const markers=[
  "if(!nativeNeeded&&!conditionalNeeded&&!conditionalLaterNeeded)return {...report,sourceAuditOnly:true}",
  'failureStage="OPTIONAL_WEATHER"',
  "await enrichP7NativeFeatureReviewWithNoaa(",
  'failureStage="READER_CONNECT"',
  'await reader.connect();await reader.query("SET ROLE phase6_private_frozen_reader_v39")',
  'failureStage="PUBLISHER_CONNECT"',
  "await publisher.connect()",
  "report.publisherLockAcquisitionAttempts=await acquireP6PublisherLockBeforeWrite",
  'await publisher.query("RESET lock_timeout")'
 ];
 const positions=markers.map(m=>body.indexOf(m));
 assert.ok(positions.every((p,i)=>p>=0&&(i===0||p>positions[i-1])),"all preparation must finish before the shared lock");
 const after=positions[positions.length-1];
 for(const m of ["await readP6T24CurrentRegistrySet(","await readCurrent(reader,t,","await phase7ProofPort.readConditionalT24Review(","await phase7ProofPort.readConditionalLaterReview(","await resolveP7ConditionalPublicationPage(","await publishP6T24PrivateRegistryOnce(","await runP6DelegatedReviewedLaterAppend("]){
  assert.ok(body.indexOf(m)>after,m+" must remain inside the serialized publication section");
 }
 const prep=body.slice(positions[0],positions[5]);
 assert.equal(prep.includes("publisher.query("),false);
 assert.equal(prep.includes("readCurrent("),false);
 assert.match(body,/await Promise\.allSettled\(\[publisher\.end\(\),reader\.end\(\),pre\.end\(\)\]\)/);
});

import {partitionP7VerifiedProofClock} from "../server/lib/disruption/phase7IndependentPreProofPublication_v39.mjs";
test("F026 conditional authenticated proof page retains still-live peers after per-member expiry or review lead loss",()=>{
 const at="2026-12-11T06:00:00.000Z";
 const row=(key,t,until)=>({key:key.repeat(64),horizon:"T-6h",selectedTNativeUtc:t,proof:{issuedAtUtc:"2026-12-11T05:50:00.000Z",validUntilUtc:until}});
 const live=row("a","2026-12-11T12:30:00.000Z","2026-12-11T06:25:00.000Z");
 const expired=row("b","2026-12-11T12:30:00.000Z",at);
 const lead=row("c","2026-12-11T12:15:00.000Z","2026-12-11T06:10:00.000Z");
 const got=partitionP7VerifiedProofClock([expired,live,lead],at);
 assert.deepEqual(got,{eligibleKeys:[live.key],heldCount:2,expiredProofCount:1,insufficientLeadCount:1});
 assert.deepEqual(partitionP7VerifiedProofClock([expired,lead],at).eligibleKeys,[]);
 assert.deepEqual(partitionP7VerifiedProofClock([live],at).eligibleKeys,[live.key]);
 assert.throws(()=>partitionP7VerifiedProofClock([live,live],at),/VERIFIED_PROOF_CLOCK_SCOPE/);
 assert.throws(()=>partitionP7VerifiedProofClock([live,{...expired,proof:{...expired.proof,issuedAtUtc:"2026-12-11T06:01:00.000Z",validUntilUtc:"2026-12-11T06:05:00.000Z"}}],at),/VERIFIED_PROOF_CLOCK_SCOPE/);
 assert.throws(()=>partitionP7VerifiedProofClock([{...live,proof:{...live.proof,validUntilUtc:"2026-12-11T06:31:00.000Z"}}],at),/VERIFIED_PROOF_CLOCK_SCOPE/);
 assert.throws(()=>partitionP7VerifiedProofClock([live],"not a clock"),/DATABASE_CLOCK/);
});

test("F026/F033 skip statically impossible append before independent review; still use fresh proof and scope before publication",()=>{
 const source=readWorkflowFile(new URL("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs",import.meta.url),"utf8");
 const body=source.slice(source.indexOf("if(conditionalLaterNeeded){"),source.indexOf("if(!nativeNeeded){await finishLater()"));
 const p=body.indexOf("const before=inspectP6ConditionalLaterAppendScope("),r=body.indexOf("await phase7ProofPort.readConditionalLaterReview("),f=body.indexOf("const live=refreshP7ResolvedConditionalPageClock("),c=body.indexOf("const checked=inspectP6ConditionalLaterAppendScope("),w=body.indexOf("await runP6DelegatedReviewedLaterAppend(");
 assert.ok(p>=0&&p<r&&r<f&&f<c&&c<w);assert.match(body,/if\(before\.staticBlock\)[\s\S]*?break;/);
});


test("UV010 retains exact proof failure classes without leaking arbitrary messages; skips only expired T24 original",async()=>{
 const {p6NativeLaterSafeFailureClass:classify,redactP6NativeLaterRuntimeFailure:redact,p6OriginalSourceExpiredAtReview:expired}=await import("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs");
 const code="HOLD_P7_PRE_PROOF_PUBLICATION_EXACT_PROOF_SET_MISSING";
 assert.deepEqual(classify(Error(code),"CONDITIONAL_LATER_ATTACH"),{status:"P6_NATIVE_LATER_FAILURE_CLASS_NO_REPLAY",stage:"CONDITIONAL_LATER_ATTACH",failureClass:"EXACT_INDEPENDENT_PROOF_PUBLICATION_HOLD",proofHoldCode:code,retryAuthorized:false,scientificAcceptanceCertified:false});
 assert.equal(redact(Error(code)),code);
 const secret="HOLD_P7_PRE_PROOF_PUBLICATION_PRIVATE_UNEXPECTED_TEXT";
 assert.equal(classify(Error(secret),"CONDITIONAL_LATER_ATTACH").failureClass,"UNKNOWN_REDACTED");
 assert.equal(redact(Error(secret)),"HOLD_P6_NATIVE_LATER_RUNTIME_REDACTED_NO_REPLAY");
 assert.equal(expired("2026-12-11T11:45:00.000Z","2026-12-11T11:44:59.999Z"),false);
 assert.equal(expired("2026-12-11T11:45:00.000Z","2026-12-11T11:45:00.000Z"),true);
 assert.equal(expired("2026-12-11T11:45:00.000Z","2026-12-11T11:45:00.001Z"),true);
 assert.throws(()=>expired(undefined,"2026-12-11T11:45:00.000Z"),/ORIGINAL_SOURCE_EXPIRY_CLOCK/);
 const body=readWorkflowFile(new URL("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs",import.meta.url),"utf8");
 const i=body.indexOf("if(p6OriginalSourceExpiredAtReview(actual.privateConditionalSourceReview.privateSourceExpiresAtUtc,current.observedDbClockUtc))"),j=body.indexOf("await phase7ProofPort.readConditionalT24Review(",i);
 assert.ok(i>=0&&j>i);assert.match(body.slice(i,j),/break;/);
});


test("UV010 F033 exposes only the existing conditional timing screen, not native sensitivity or eligibility authority",async()=>{
 const {summarizeP6ConditionalInitialTiming:summary}=await import("../server/lib/disruption/phase6StoredSourceNativeCandidateAudit_v39.mjs");
 const screen={currentLeadSeconds:900,screenedCount:6,boundAfterCutoff:1,cutoffAtOrAfterExpiry:0,stalenessExceeded:1,cutoffElapsed:1,leadOnlyHoldCount:2,eligibleAtCurrentLead:1,eligibleAt900:1,eligibleAt600:2,eligibleAt300:3};
 assert.deepEqual(summary({...screen,privateIdentity:"SECRET"}),{...screen,measurement:"INITIAL_CONDITIONAL_TIMING_SCREEN_NOT_MATCHED_OR_AUTHORIZED",policyChanged:false});
 assert.equal(summary(null),null);assert.equal(summary(undefined),null);
 assert.equal(summary({...screen,screenedCount:5}),null);
 assert.equal(summary({...screen,eligibleAt600:4}),null);
 assert.equal(summary({...screen,eligibleAt300:4}),null);
 assert.equal(summary({...screen,boundAfterCutoff:"1"}),null);
 assert.equal(summary({...screen,currentLeadSeconds:0}),null);
 const src=readWorkflowFile(new URL("../server/lib/disruption/phase6StoredSourceNativeCandidateAudit_v39.mjs",import.meta.url),"utf8");
 assert.match(src,/initialTimingScreen:summarizeP6ConditionalInitialTiming\(conditionalReview\.report\.initialTimingScreen\)/);
});


test("F026/F042 optional standalone receipt is deferred until every base append, and outside the publisher lock",()=>{
 const source=readWorkflowFile(new URL("../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs",import.meta.url),"utf8");
 const body=source.slice(source.indexOf("if(conditionalLaterNeeded){"),source.indexOf("if(!nativeNeeded){await finishLater()"));
 const append=body.indexOf("await runP6DelegatedReviewedLaterAppend("),readback=body.indexOf("if(committed.automatedDelegatedDaySignatureIssued===true)"),queue=body.indexOf("pendingStandalone.push({page:live,committed})");
 assert.ok(append>=0&&append<readback&&readback<queue);
 assert.equal(body.includes("await publishP7StandaloneReceiptsAfterRegistry("),false);
 const finish=source.slice(source.indexOf("const finishLater=async()=>"),source.indexOf("if(conditionalLaterNeeded){"));
 assert.match(finish,/pg_advisory_unlock/);assert.match(finish,/PUBLISHER_LOCK_RELEASE_UNVERIFIED/);
 const native=source.slice(source.indexOf("if(!nativeNeeded){await finishLater()"));
 assert.ok(native.lastIndexOf("await finishLater();")>native.lastIndexOf("await runP6DelegatedReviewedLaterAppend("));
 const drain=source.slice(source.indexOf("export async function runP6DeferredStandaloneReceiptQueue("),source.indexOf("export async function runP6NativeLaterRuntime("));
 assert.ok(drain.indexOf("await release()")<drain.indexOf("await publish("));
 assert.match(drain,/P6_CONDITIONAL_BASE_PRE_REGISTRY_COMMITTED_OPTIONAL_RECEIPT_HOLD_NO_REPLAY/);
});


test("W076/H076 T253: both actual PRE page selectors honor the admitted lead at millisecond boundaries and preserve live peers",()=>{
 const clock="2035-11-25T05:00:00.000Z",at=Date.parse(clock),offsets=[899999,900000,900001,1199999,1200000,1200001,1800000];
 const ids=offsets.map((_,i)=>"leg:g5a:"+String(i+1).repeat(64));
 for(const horizon of ["T-24h","T-6h","T-90m"]){
  const current=horizon==="T-24h"?{status:"CURRENT_PRIVATE_T24_REGISTRY_SET_NO_GO",runDayIndex:2,observedDbClockUtc:clock,privateExistingFlightIds:new Set()}:
   {index:{redactedSummary:{runDayIndex:2,observedDbClockUtc:clock},privateParsedIndex:{runDayIndex:2,manifestSha256:hash,entries:[]}}};
  const select=horizon==="T-24h"?selectP6ConditionalT24ReviewPage:selectP6ConditionalLaterPage;
  const actual=minimumReviewLeadSeconds=>({privateConditionalSourceScope:{minimumReviewLeadSeconds,source:{horizon,runDayIndex:2,manifestSha256:hash}},privateConditionalSourceReview:{privateFeatureDrafts:ids.map(flightInstanceId=>({flightInstanceId})),memberReview:{privateReviewProposals:ids.map((flightInstanceId,i)=>({flightInstanceId,predictionCutoffUtc:new Date(at+offsets[i]).toISOString()}))}}});
  assert.deepEqual(select(actual(900),current),ids.slice(2));
  assert.deepEqual(select(actual(1200),current),ids.slice(5));
  assert.deepEqual(select(actual(1200),current,new Set([ids[5]])),[ids[6]]);
  for(const lead of [undefined,299,300,600,899,900.5,3601,NaN])assert.throws(()=>select(actual(lead),current),/CONDITIONAL_(T24|LATER)_PAGE_SCOPE/);
  if(horizon!=="T-24h"){
   const inventory=actual(1200);inventory.privateConditionalSourceReview.report={status:"CONDITIONAL_SERVICE_IDENTITY_INVENTORY_NOT_PRE_ELIGIBLE",predictionTimingReviewed:false};
   for(const m of inventory.privateConditionalSourceReview.memberReview.privateReviewProposals)m.forecastReferenceEvidence="PENDING_T24_REVIEW";
   assert.deepEqual(select(inventory,current),ids);
  }
 }
});


import {runP6DeferredStandaloneReceiptQueue} from "../scripts/v39_phase6_stored_source_postcommit_native_later_v39.mjs";
test("W065/H065 W068/H068 T252/T253: deferred optional receipts cannot block base pages, replay, or use expired original custody",async()=>{
 const page=(n,expires="2026-12-13T11:15:00.000Z")=>({packetCount:n,standaloneReceiptDeferredCount:n,privateSourceExpiresAtUtc:expires});
 const entry=(n,expires)=>({page:page(n,expires),committed:{verifiedPacketCount:n}});
 const report=()=>({conditionalCommittedShardCount:3,conditionalStandaloneReceiptAcknowledgedCount:0,conditionalStandaloneReceiptDeferredCount:6});
 const clock="2026-12-13T11:05:00.000Z";
 const pending=[entry(2),entry(1,clock),entry(3)],r=report(),order=["base-1","base-2","base-3"];
 const opts={report:r,release:async()=>order.push("unlock"),readClock:async()=>clock,publish:async(p,c)=>{
  assert.equal(p.packetCount,c.verifiedPacketCount);order.push("optional-"+p.packetCount);return {committedCount:p.packetCount-1,deferredCount:1};
 }};
 await runP6DeferredStandaloneReceiptQueue(pending,opts);
 assert.deepEqual(order,["base-1","base-2","base-3","unlock","optional-2","optional-3"]);
 assert.equal(pending.length,0);assert.equal(r.conditionalStandaloneReceiptAcknowledgedCount,3);assert.equal(r.conditionalStandaloneReceiptDeferredCount,3);assert.equal(r.conditionalStandaloneReceiptExpiredBeforeAttemptCount,1);
 await runP6DeferredStandaloneReceiptQueue(pending,opts);assert.equal(order.length,6);
 for(const mode of ["unlock","unknown-ack","invalid-ack","invalid-clock"]){
  const q=[entry(2),entry(1),entry(3)],r=report(),seen=[],events=[];
  const o={report:r,release:async()=>{seen.push("unlock");if(mode==="unlock")throw Error("lost unlock");},
   readClock:async()=>mode==="invalid-clock"?"invalid":clock,
   publish:async()=>{seen.push("optional");if(mode==="unknown-ack")throw Error("unknown optional commit");return {committedCount:3,deferredCount:0};},
   onFailureClass:x=>events.push(x)};
  await assert.rejects(runP6DeferredStandaloneReceiptQueue(q,o));
  assert.deepEqual(seen,mode==="unlock"||mode==="invalid-clock"?["unlock"]:["unlock","optional"]);
  assert.equal(q.length,0);assert.equal(r.conditionalStandaloneReceiptAcknowledgedCount,0);assert.equal(r.conditionalStandaloneReceiptDeferredCount,6);
  if(mode!=="unlock")assert.equal(events[0].retryAuthorized,false);
  await runP6DeferredStandaloneReceiptQueue(q,o);assert.equal(seen.length,mode==="unlock"||mode==="invalid-clock"?1:2);
 }
});
