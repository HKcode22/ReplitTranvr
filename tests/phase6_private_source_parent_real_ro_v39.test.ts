import {createHash,generateKeyPairSync} from "node:crypto";
import {describe,it,expect} from "vitest";
import {inspectDay8Plan,scopeHostedDay8T24SourceObservation,scopeHostedDay8SourceObservation,requireHostedDay8PausedScope,DAY8_HOSTED_MANIFEST,DAY8_HOSTED_CALENDAR} from "../scripts/v39_phase6_day08_plan_preflight.mjs";
import {admitP6RealPrivateSourceParentReadOnly,
 runP6RealPrivateSourceParentReadOnly,readP6SelectedStoredSourceDays}
 from "../scripts/v39_phase6_private_source_parent_readonly_v39.mjs";
const H=(s:string)=>createHash("sha256").update(s).digest("hex");
const hex=(c:string)=>c.repeat(64),main="f".repeat(40),
 manifest=hex("a"),release=hex("b"),rights=hex("c"),contract=hex("d");
const path="data-collection/phase5/frozen/source_12345678.json";
const packet="data-collection/phase5/frozen/sourceq_12345678.json";
const dbNow="2026-11-14T06:00:00.000Z";
const plan="2026-11-14T06:30:00.000Z",latest="2026-11-14T06:45:00.000Z";
const digest=H("due source one");
const b64=(x:unknown)=>Buffer.from(JSON.stringify(x)).toString("base64");
function fixture(){
 const login="phase6_private_reader_login_ci_checks";
 const pins={
  independentExternalReviewerSignaturePinsApproved:true,
  privateDayIndexReadOnlyApproved:true,
  existingPaidGithubDispatchApproved:false,
  expectedReaderSessionLogin:login,expectedRunDayIndex:1,
  expectedIndexRevision:1,expectedIndexSha256:H("signed index"),
  expectedPreviousIndexSha256:null,expectedReviewedCodeSha:main,
  expectedManifestSha256:manifest,expectedCalendarSha256:H("calendar"),
  expectedReleaseSha256:release,expectedRightsSha256:rights,
  expectedExternalReviewEvidenceSha256:H("review evidence"),
  expectedReviewerPublicKeyFingerprintSha256:H("fingerprint")
 };
 const wire={review:{
  runDayIndex:1,indexRevision:1,
  reviewedAtUtc:"2026-11-14T05:50:00.000Z",
  validUntilUtc:"2026-11-14T06:50:00.000Z",
  retentionNotAfterUtc:"2026-11-15T06:00:00.000Z"
 },signatureBase64:"SYNTHETIC_ONLY_NEVER_A_REAL_ED25519_SIGNATURE"};
 const reviews=[{pins,wire,
  publicKeyPem:"-----BEGIN PUBLIC KEY-----\nSYNTHETIC_NOT_VALID\n-----END PUBLIC KEY-----"}];
 const env:Record<string,string>={
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"schedule",
  GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:main,
  P6_PRIVATE_SOURCE_PARENT_RO_MAIN_SHA:main,
  P6_PRIVATE_SOURCE_PARENT_RO_OWNER_APPROVED:"1",
  P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"true",
  ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",
  V39_PHASE6_OWNER_APPROVED:"0",
  AERODATABOX_API_KEY:"",AERODATABOX_WEBHOOK_SECRET:"",
  RAPIDAPI_KEY:"",DATABASE_URL:"",V39_DATABASE_RUNTIME_URL:"",
  P5_V39_PRE_DATABASE_URL:"",P5_V39_PREPARE_DATABASE_URL:"",
  P5_V39_OTHER_REST_REVIEW_DATABASE_URL:"",
  P5_V39_OTHER_REST_RESERVE_DATABASE_URL:"",
  GITHUB_TOKEN:"OFFLINE_GITHUB_HISTORY_READ_TOKEN_ONLY",
  V39_P5_MANIFEST_SHA256:manifest,V39_P5_RELEASE_SHA256:release,
  V39_P5_RIGHTS_SHA256:rights,V39_P5_PROVIDER_CONTRACT_SHA256:contract,
  V39_P5_SOURCE_DATABASE_URL:
   "postgresql://phase5_p5_source_login_20261108:ci@" +
   "ep-no-live-source.us-east-1.aws.neon.tech/neondb?sslmode=require",
  P6_PRIVATE_READER_DATABASE_URL:
   "postgresql://"+login+":ci@ep-no-live-reader.us-east-1.aws.neon.tech" +
   "/neondb?sslmode=require",
  P6_PRIVATE_SOURCE_PARENT_RO_DAY_REVIEWS_BASE64:b64(reviews)
 };
 const registry=Buffer.from(JSON.stringify({
  schema:"v39.phase5.signed-per-day-source-batch-readonly.v1",
  manifestSha256:manifest,runDayIndex:1,
  entries:[{filePath:packet,expectedPacketSha256:H("packet"),
   expectedQueryDigestSha256:digest}]
 }));
 const route={
  lane:"SOURCE",runDayIndex:1,shardIndex:1,
  signedFrozenPath:path,signedFrozenSha256:H(registry),
  routingIntentSha256:H("intent"),
  notBeforeUtc:"2026-11-14T05:30:00.000Z",
  hardLatestUtc:"2026-11-14T06:40:00.000Z",
  boundSourceRegistryPath:null,boundSourceRegistrySha256:null,
  privateBytesOnlyFromRestrictedReader:true,
  independentlyAuthenticatedGHHistoryRequired:true,
  newPaidDispatchAuthorizedHere:false
 };
 const day:any={redactedSummary:{
  schema:"v39.phase6.day-epoch-exact-source-pre-post-original-semantics-no-go.v1",
  status:"ED25519_DAY_EPOCH_ORIGINAL_SOURCE_PRE_POST_SEMANTICS_PASS_NO_GO",
  runDayIndex:1,externallySignedDayEpochIndexSha256:H("signed index"),
  observedRealPgClockUtc:dbNow,
  reviewedEd25519SourceWasOriginalDayBytes:true,
  originalV0096GlobalChainNotUsed:true,
  derivedProjectionIsNotAnAdditionalReviewerSignature:true,
  phase6PaidGo:false,providerCalls:0,
  databaseWrites:0,githubChildDispatches:0
 }};
 Object.defineProperty(day,"privateRoutingCandidates",{
  enumerable:false,writable:false,value:[route]
 });
 Object.defineProperty(day,"getFrozen",{
  enumerable:false,writable:false,value:()=>Buffer.from(registry)
 });
 const scan={
  schema:"v39.phase5.github-upcoming-source-queue-observer.v1",
  checkedAtDatabaseUtc:dbNow,
  manifestSha256:manifest,observedQueries:1,
  providerCalls:0,databaseWrites:0,externalGithubDispatches:0,
  signedDaySourceBatch:null,signedPacketHandoff:null,
  candidates:[{queryDigestSha256:digest,runDayIndex:1,
   status:"DUE_SOON_REVIEW_REQUIRED_NO_PAID_DISPATCH",
   plannedDispatchUtc:plan,latestDispatchUtc:latest}]
 };
 const history={total_count:0,workflow_runs:[]};
 return{env,day,scan,history,reviews,pins,wire};
}
describe("original 10-minute SOURCE parent real private NO-GO gate",()=>{
 it("admits only GH main, distinct scoped SOURCE+private reader, bounded independent review",()=>{
  const f=fixture(),out=admitP6RealPrivateSourceParentReadOnly(f.env);
  expect(out.reviews).toHaveLength(1);
  expect(out.scope.expectedSourceRole).toBe("phase5_fids_source_prod_20261107");
  expect(out.scope.expectedManifestSha256).toBe(manifest);
  expect(out.mainSha).toBe(main);
  expect(JSON.stringify(out)).not.toContain("ci@ep-no-live");
  expect(JSON.stringify(out)).not.toContain("GITHUB_HISTORY_READ_TOKEN_ONLY");
  expect(JSON.stringify(out)).not.toContain("signatureBase64");
  expect(Object.keys(out)).not.toContain("sourceUrl");
  expect(Object.keys(out)).not.toContain("readerUrl");
 });
 it("accepts manual read-only request independently of old paid/legacy job",()=>{
  const f=fixture();f.env.GITHUB_EVENT_NAME="workflow_dispatch";
  f.env.P6_PRIVATE_SOURCE_PARENT_RO_ENABLED="false";
  f.env.P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM=
   "READ_ONLY_AUTHENTIC_PRIVATE_DAY_SOURCE_NO_PROVIDER_NO_DISPATCH";
  expect(admitP6RealPrivateSourceParentReadOnly(f.env).reviews).toHaveLength(1);
 });
 it("refuses paid mode, provider credentials, GitHub wrong main and unapproved study day before SQL",()=>{
  for(const change of [
   {ADB_AUTO_COLLECT:"1"},{V39_PHASE6_PROCESS_ARMED:"1"},
   {AERODATABOX_API_KEY:"SEPARATE_PROVIDER_KEY_MUST_NOT_ENTER_RO"},
   {GITHUB_REF:"refs/heads/feature"},
   {GITHUB_EVENT_NAME:"pull_request"},
   {GITHUB_RUN_ATTEMPT:"2"},
   {P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"false"},
   {P6_PRIVATE_SOURCE_PARENT_RO_MAIN_SHA:"a".repeat(40)},
   {DATABASE_URL:"postgres://APP_OWNER_FORBIDDEN"}
  ]){
   const f=fixture();
   expect(()=>admitP6RealPrivateSourceParentReadOnly({...f.env,...change})).
    toThrow(/HOLD_P6_PRIVATE_SOURCE_PARENT_RO_/);
  }
 });
 it("refuses wrong SOURCE/PRIVATE DB or fake cross-role SSL override",()=>{
  for(const which of [
   {V39_P5_SOURCE_DATABASE_URL:
    "postgresql://neondb_owner:ci@ep-x.neon.tech/neondb?sslmode=require"},
   {P6_PRIVATE_READER_DATABASE_URL:
    "postgresql://neondb_owner:ci@ep-x.neon.tech/neondb?sslmode=require"},
   {P6_PRIVATE_READER_DATABASE_URL:
    "postgresql://phase6_private_reader_login_ci_checks:ci@evil.invalid/neondb?sslmode=require"},
   {P6_PRIVATE_READER_DATABASE_URL:
    "postgresql://phase6_private_reader_login_ci_checks:ci@ep-x.neon.tech/neondb?sslmode=disable"}
  ]){
   const f=fixture();
   expect(()=>admitP6RealPrivateSourceParentReadOnly({...f.env,...which})).
    toThrow(/HOLD_P6_PRIVATE_SOURCE_PARENT_RO_/);
  }
 });
 it("requires unique day, index code/rights and no claim of paid admission",()=>{
  for(const tweak of [
   {expectedReviewedCodeSha:"e".repeat(40)},
   {expectedRightsSha256:hex("e")},
   {privateDayIndexReadOnlyApproved:false},
   {existingPaidGithubDispatchApproved:true},
   {expectedRunDayIndex:32}
  ]){
   const f=fixture(),changed=[
    {...f.reviews[0],pins:{...f.pins,...tweak}}
   ];
   f.env.P6_PRIVATE_SOURCE_PARENT_RO_DAY_REVIEWS_BASE64=b64(changed);
   expect(()=>admitP6RealPrivateSourceParentReadOnly(f.env)).
    toThrow(/HOLD_P6_PRIVATE_SOURCE_PARENT_RO_/);
  }
 });
 it("connects existing original SOURCE queue+authenticated day+complete GH history, NO dispatch",async()=>{
  const f=fixture(),calls:string[]=[];
  const out=await runP6RealPrivateSourceParentReadOnly(f.env,{
   readSource:async (ctx:any)=>{
    expect(ctx.scope.expectedManifestSha256).toBe(manifest);
    calls.push("SOURCE_RO");
    return f.scan;
   },
   readDays:async (ctx:any)=>{
    expect(ctx.reviews[0].pins.expectedRunDayIndex).toBe(1);
    calls.push("PRIVATE_DAY_ED25519_READER");
    return[f.day];
   },
   readHistory:async (_scan:any)=>{
    calls.push("COMPLETE_GITHUB_HISTORY_READ");
    return f.history;
   }
  });
  expect(calls).toEqual(["SOURCE_RO","PRIVATE_DAY_ED25519_READER",
   "COMPLETE_GITHUB_HISTORY_READ"]);
  expect(out.candidateCount).toBe(1);
  expect(out.githubDispatches).toBe(0);
  expect(out.providerCalls).toBe(0);
  expect(out.databaseWrites).toBe(0);
  expect(out.phase6PaidGo).toBe(false);
  expect(out.completeGHChildRunHistoryConsulted).toBe(true);
  expect(JSON.stringify(out)).not.toContain(path);
  expect(JSON.stringify(out)).not.toContain(digest);
 });
 it("redacts failures and never silently dispatches when GH history missing",async()=>{
  const f=fixture();
  await expect(runP6RealPrivateSourceParentReadOnly(f.env,{
   readSource:async()=>f.scan,
   readDays:async()=>[f.day],
   readHistory:async()=>{throw Error("PRIVATE_SOURCE_SQL_OR_GH_TOKEN_SECRET");}
  })).rejects.toThrow(
   "AUTHENTICATED_PRIVATE_SOURCE_QUEUE_OR_HISTORY_HOLD_REDACTED");
 });
});

describe("stored parent rolling days (no external calls)",()=>{
 function stored(){
  const f=fixture();
  const {publicKey}=generateKeyPairSync("ed25519");
  const pem=publicKey.export({format:"pem",type:"spki"}).toString();
  const fp=createHash("sha256").update(publicKey.export({format:"der",type:"spki"})).digest("hex");
  Object.assign(f.env,{
   P6_PRIVATE_SOURCE_PARENT_RO_DAY_REVIEWS_BASE64:"",
   P6_PRIVATE_SOURCE_REVIEW_MODE:"stored",P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"1",
   P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:b64({independentStudyTrustPinsApproved:true,
    expectedReaderSessionLogin:f.pins.expectedReaderSessionLogin,reviewedCodeSha:main,
    manifestSha256:manifest,calendarSha256:H("calendar"),releaseSha256:release,
    rightsSha256:rights,dayReviewerPublicKeyPem:pem,dayReviewerFingerprintSha256:fp,
    queryReviewerPublicKeyPem:pem,queryReviewerFingerprintSha256:fp})
  });
  f.day.redactedSummary.indexRevision=1;
  return f;
 }
 it("permits the exact existing relay wake only for the paused hosted read-only Day8 reviewer",async()=>{
  const f=stored();
  const trust=JSON.parse(Buffer.from(f.env.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64,"base64").toString("utf8"));
  const anchor="9c9cddb1aaeb04934d94af2937ee158e6d991f6c";
  Object.assign(trust,{reviewedCodeSha:anchor,manifestSha256:DAY8_HOSTED_MANIFEST,calendarSha256:DAY8_HOSTED_CALENDAR});
  Object.assign(f.env,{
   GITHUB_EVENT_NAME:"workflow_dispatch",GITHUB_ACTOR:"HKcode22",GITHUB_TRIGGERING_ACTOR:"HKcode22",
   P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM:"RUN_CURRENT_SIGNED_SOURCE_POST_CYCLE",
   P6_PRIVATE_SOURCE_PARENT_RO_MAIN_SHA:anchor,P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64:b64(trust),
   P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:main,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:main,
   V39_P5_MANIFEST_SHA256:DAY8_HOSTED_MANIFEST,V39_P5_CALENDAR_HASH:DAY8_HOSTED_CALENDAR,
   P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",
   P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:main+":"+main,P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
   P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false"
  });
  const env=f.env;
  expect(()=>requireHostedDay8PausedScope(env)).toThrow(/HOSTED_DAY8_PAUSED_SCOPE/);
  expect(()=>requireHostedDay8PausedScope(env,{allowPrepareWake:true})).toThrow(/HOSTED_DAY8_PAUSED_SCOPE/);
  expect(requireHostedDay8PausedScope(env,{allowSourceReviewWake:true})).toBe(8);
  const scan={...f.scan,manifestSha256:DAY8_HOSTED_MANIFEST,observedQueries:0,candidates:[]};
  let reads=0;
  const options={readSource:async()=>{reads++;return scan;},
   readDays:async()=>{throw Error("NO_PRIVATE_DAY_READ_EXPECTED");},
   readHistory:async()=>{throw Error("NO_HISTORY_EXPECTED");}};
  const out=await runP6RealPrivateSourceParentReadOnly(env,options);
  expect(out).toMatchObject({hostedDay8ReadOnly:true,paidAuthorizationGranted:false,githubDispatches:0,
   databaseWrites:0,providerCalls:0,paidPhase6Go:false,candidateCount:0});
  expect(reads).toBe(1);
  for(const change of [
   {GITHUB_ACTOR:"other"},{GITHUB_TRIGGERING_ACTOR:"other"},{GITHUB_RUN_ATTEMPT:"2"},
   {P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:""},{P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:""},
   {P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:""},{P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:""},
   {P6_PRIVATE_SOURCE_PARENT_RO_ENABLED:"false"},{P6_PRIVATE_SOURCE_REVIEW_MODE:"static"},
   {P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"true"},{P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"true"},
   {P6_PRIVATE_POST_PARENT_ENABLED:"true"},{P6_NONPAID_SOURCE_CONFIRM:"unexpected"},
   {V39_P5_CALENDAR_HASH:H("wrong")}
  ])await expect(runP6RealPrivateSourceParentReadOnly({...env,...change},options)).rejects.toThrow(/HOSTED_DAY8_PAUSED_SCOPE/);
  await expect(runP6RealPrivateSourceParentReadOnly(env,{...options,storedCapacityProfile:true})).rejects.toThrow(/HOSTED_DAY8_PAUSED_SCOPE/);
  expect(reads).toBe(1);
 });
 it("selects from original due queue, admits exact revision and opaque child inputs",async()=>{
  const f=stored(),calls:string[]=[];
  expect(admitP6RealPrivateSourceParentReadOnly(f.env).reviewMode).toBe("stored");
  const out=await runP6RealPrivateSourceParentReadOnly(f.env,{
   readSource:async()=>f.scan,
   readDays:async (_ctx:any,selection:any)=>{
    expect(selection.dayIndices).toEqual([1]);calls.push("DUE_DAY");
    return {days:[f.day],unavailableDayIndices:[]};
   },
   readHistory:async()=>f.history
  });
  expect(calls).toEqual(["DUE_DAY"]);
  expect(out.candidateCount).toBe(1);
  expect(out.privateStoredChildInputProposals[0]).toMatchObject({
   private_transport:"stored",signed_registry_file:"PRIVATE_STORED",
   frozen_release_file:"PRIVATE_STORED",day_index_revision:"1",
   day_index_sha256:f.pins.expectedIndexSha256,query_digest:digest});
  expect(JSON.stringify(out)).not.toContain(path);
  expect(JSON.stringify(out)).not.toContain(digest);
  expect(out.githubDispatches).toBe(0);
 });
 it("S025/S038: internal dispatcher plans signed due inputs without preliminary history I/O",async()=>{
  const f=stored();let reads=0;
  const options={readSource:async()=>f.scan,readDays:async()=>({days:[f.day],unavailableDayIndices:[]}),readHistory:async()=>{reads++;throw Error("PRELIMINARY_HISTORY_MUST_NOT_RUN");}};
  const out=await runP6RealPrivateSourceParentReadOnly(f.env,{...options,storedCapacityProfile:true,deferChildHistoryToDispatcher:true});
  expect(reads).toBe(0);
  expect(out).toMatchObject({candidateCount:1,eligibleDueSignedBeforeChildHistory:1,eligibleDueUnsubmitted:null,alreadySubmittedGitHubChildren:null,completeGHChildRunHistoryConsulted:false,childHistoryDeferredToDispatcher:true,githubDispatches:0});
  expect(out.privateStoredChildInputProposals[0].query_digest).toBe(digest);
  await expect(runP6RealPrivateSourceParentReadOnly(f.env,{...options,deferChildHistoryToDispatcher:true})).rejects.toThrow("DEFERRED_CHILD_HISTORY_REQUIRES_STORED_CAPACITY_PROFILE");
 });
 it("one missing review defers its own day but preserves the valid other day",async()=>{
  const f=stored();
  const missing={...f.scan.candidates[0],runDayIndex:2,queryDigestSha256:H("unavailable day2")};
  const scan={...f.scan,observedQueries:2,candidates:[f.scan.candidates[0],missing]};
  const calls:number[]=[];
  const result=await runP6RealPrivateSourceParentReadOnly(f.env,{
   readSource:async()=>scan,
   readDays:async (_ctx:any,selection:any)=>readP6SelectedStoredSourceDays(selection.dayIndices,
    async (d:number)=>{calls.push(d);
     if(d===2)throw Error("HOLD_P6_STORED_REVIEW_CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED");
     return f.day;},async (x:any)=>x),
   readHistory:async()=>f.history
  });
  expect(calls).toEqual([1,2]);
  expect(result.candidateCount).toBe(1);
  expect(result.unavailableSelectedDayCount).toBe(1);
  expect(result.unavailableSelectedDueQueryCount).toBe(1);
  expect(result.privateStoredChildInputProposals[0].query_digest).toBe(digest);
  expect(JSON.stringify(result)).not.toContain(missing.queryDigestSha256);
 });
 it("all unavailable is explicit no dispatch, wrong/duplicate day or integrity error holds",async()=>{
  const f=stored();
  const options={readSource:async()=>f.scan,readHistory:async()=>{throw Error("NO_HISTORY_EXPECTED");}};
  const empty=await runP6RealPrivateSourceParentReadOnly(f.env,{...options,
   readDays:async()=>({days:[],unavailableDayIndices:[1]})});
  expect(empty.status).toBe("SELECTED_SOURCE_DAY_REVIEWS_UNAVAILABLE_NO_DISPATCH");
  expect(empty.unavailableSelectedDueQueryCount).toBe(1);
  for(const result of [{days:[],unavailableDayIndices:[]},
   {days:[f.day],unavailableDayIndices:[1]},{days:[],unavailableDayIndices:[2]}])
   await expect(runP6RealPrivateSourceParentReadOnly(f.env,{...options,readDays:async()=>result}))
    .rejects.toThrow(/AUTHENTICATED_PRIVATE_SOURCE_QUEUE_OR_HISTORY_HOLD/);
  for(const error of ["HOLD_P6_STORED_REVIEW_INVALID_STORED_WIRE_BYTES",
   "HOLD_P6_STORED_REVIEW_RESTRICTED_READ_OR_SIGNATURE_HOLD_REDACTED",
   "HOLD_P6_STORED_REVIEW_EXACT_COMMITTED_REVIEW_NOT_FOUND"]){
   await expect(readP6SelectedStoredSourceDays([1,2],async()=>{throw Error(error);},async()=>f.day))
    .rejects.toThrow(error);
  }
  await expect(readP6SelectedStoredSourceDays([2],async()=>f.day,async x=>x))
   .rejects.toThrow(/HYDRATED_DAY_SELECTOR_DRIFT/);
 });
 it("idle does not read historical packets, and mode mixing fails",async()=>{
  const f=stored();
  const out=await runP6RealPrivateSourceParentReadOnly(f.env,{
   readSource:async()=>({...f.scan,observedQueries:0,candidates:[]}),
   readDays:async()=>{throw Error("NO_DAY_READ_EXPECTED");},
   readHistory:async()=>{throw Error("NO_HISTORY_EXPECTED");}
  });
  expect(out.status).toBe("NO_DUE_SOURCE_DAYS_NO_PRIVATE_READ_OR_DISPATCH");
  expect(out.githubDispatches).toBe(0);
  expect(()=>admitP6RealPrivateSourceParentReadOnly({...f.env,
   P6_PRIVATE_SOURCE_PARENT_RO_DAY_REVIEWS_BASE64:b64(f.reviews)})).toThrow(/MUST_NOT_MIX/);
  expect(()=>admitP6RealPrivateSourceParentReadOnly({...f.env,
   P6_PRIVATE_SOURCE_STORED_REVIEW_APPROVED:"0"})).toThrow(/APPROVAL_REQUIRED/);
 });
});


describe("S009 hosted T24 routing evidence (no provider or paid admission)",()=>{
 it("uses the exact original four slots and refuses a partial or changed denominator",()=>{
  const p=inspectDay8Plan().horizons[0];
  const four=p.firstQueryKeys.map((queryKey:string,i:number)=>({queryKey,queryDigestSha256:H("day8-"+i),
   runDayIndex:8,horizon:"T-24h",slot:queryKey.split(".")[2],plannedDispatchUtc:p.firstDispatchUtc,
   status:"DUE_SOON_REVIEW_REQUIRED_NO_PAID_DISPATCH"}));
  const other={...four[0],queryKey:"p6.d8.HUB.T-24h.s1.p1.r2",queryDigestSha256:H("later refresh")};
  const scan={...fixture().scan,manifestSha256:DAY8_HOSTED_MANIFEST,checkedAtDatabaseUtc:p.prearmOpensUtc,
   observedQueries:5,candidates:[other,...four]};
  const x=scopeHostedDay8T24SourceObservation(scan);
  expect(x.scan.candidates).toEqual(four);expect(x.evidence.fullQueueObservedQueries).toBe(5);
  expect(x.evidence.originalFirstWindowObservedQueries).toBe(4);expect(x.evidence.paidAuthorizationGranted).toBe(false);
  const prior={...four[0],status:"PREARMED_OR_RESERVED_REQUIRES_SEPARATE_READBACK"};
  expect(scopeHostedDay8T24SourceObservation({...scan,candidates:[other,prior,...four.slice(1)]}).scan.candidates).toHaveLength(0);
  expect(scopeHostedDay8T24SourceObservation({...scan,checkedAtDatabaseUtc:"2026-12-02T03:30:00.001Z"}).scan.candidates).toHaveLength(0);
  for(const candidates of [[other,...four.slice(1)],[other,...four.slice(0,3),{...four[3],queryDigestSha256:four[0].queryDigestSha256}],
   [other,...four.slice(0,3),{...four[3],plannedDispatchUtc:"2026-12-02T04:00:00.000Z"}]]){
   expect(()=>scopeHostedDay8T24SourceObservation({...scan,observedQueries:candidates.length,candidates})).toThrow(/HOLD_DAY8_PREFLIGHT_HOSTED_DAY8_/);
  }
 });
 it("refuses a hosted selector without the exact paused claim and independent stored trust before reads",async()=>{
  const f=fixture();
  const env={...f.env,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:main,P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:main,
   V39_P5_MANIFEST_SHA256:DAY8_HOSTED_MANIFEST,V39_P5_CALENDAR_HASH:DAY8_HOSTED_CALENDAR,
   P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86",
   P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:main+":"+main,P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",
   P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false"};
  expect(requireHostedDay8PausedScope(env)).toBe(8);
  expect(()=>requireHostedDay8PausedScope({...env,P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:""})).toThrow(/HOSTED_DAY8_PAUSED_SCOPE/);
  let reads=0;
  await expect(runP6RealPrivateSourceParentReadOnly({...f.env,P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:main},{
   readSource:async()=>{reads++;return f.scan;}
  })).rejects.toThrow(/HOSTED_DAY8_PAUSED_SCOPE/);
  expect(reads).toBe(0);
 });
});


describe("S009/S012 bounded hosted original later SOURCE read-only readiness",()=>{
 it("selects only the actual original horizon and its four keys, never adjacent refreshes or another horizon",()=>{
  const plan=inspectDay8Plan(),all=plan.horizons.flatMap((f:any)=>f.firstQueryKeys.map((queryKey:string,i:number)=>({
   queryKey,queryDigestSha256:H(f.horizon+"-"+i),runDayIndex:8,horizon:f.horizon,
   slot:queryKey.split(".")[2],plannedDispatchUtc:f.firstDispatchUtc,status:"DUE_SOON_REVIEW_REQUIRED_NO_PAID_DISPATCH"
  })));
  const extras=[{...all[0],queryKey:"p6.d8.HUB.T-24h.s1.p1.r2",queryDigestSha256:H("refresh")},
   {...all[4],queryKey:"p6.d8.HUB.T-6h.s2.p1.r1",queryDigestSha256:H("second partition")}];
  const candidates=[...extras,...all],base={...fixture().scan,manifestSha256:DAY8_HOSTED_MANIFEST,
   observedQueries:candidates.length,candidates};
  for(const f of plan.horizons){
   const out=scopeHostedDay8SourceObservation({...base,checkedAtDatabaseUtc:f.prearmOpensUtc});
   expect(out.scan.candidates.map((r:any)=>r.queryKey)).toEqual(f.firstQueryKeys);
   expect(out.evidence).toMatchObject({hostedDay8Horizon:f.horizon,allFourUnreservedDue:true,
    requiresIndependentFreshT24Witness:f.horizon!=="T-24h",independentFreshT24WitnessVerified:false,paidAuthorizationGranted:false});
   const partial=candidates.filter(x=>x.queryKey!==f.firstQueryKeys[0]);
   expect(()=>scopeHostedDay8SourceObservation({...base,checkedAtDatabaseUtc:f.prearmOpensUtc,
    candidates:partial,observedQueries:partial.length})).toThrow(/HOSTED_DAY8_INCOMPLETE_FIRST_WINDOW/);
   const reserved=candidates.map(x=>x.queryKey===f.firstQueryKeys[0]?{...x,status:"PREARMED_OR_RESERVED_REQUIRES_SEPARATE_READBACK"}:x);
   expect(scopeHostedDay8SourceObservation({...base,checkedAtDatabaseUtc:f.prearmOpensUtc,candidates:reserved}).scan.candidates).toHaveLength(0);
  }
  const idle=scopeHostedDay8SourceObservation({...base,checkedAtDatabaseUtc:"2026-12-02T10:00:00.000Z"});
  expect(idle.scan.candidates).toHaveLength(0);expect(idle.evidence.hostedDay8Horizon).toBeNull();
  expect(idle.evidence.paidAuthorizationGranted).toBe(false);
 });
});
