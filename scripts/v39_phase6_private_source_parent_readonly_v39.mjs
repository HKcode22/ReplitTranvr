import {excludeP6KnownNoPhysicalStartSubmissions} from "../server/lib/disruption/phase6KnownSourceNoPhysicalStart_v39.mjs";
import {p6ReviewedPolicyMatchesRuntime} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
/**
 * REAL existing Phase5 10-minute SOURCE schedule: optional READ-ONLY
 * authenticated private run-day SOURCE due-review, never a GH dispatcher.
 * It reuses Stage28 dedicated SOURCE queue/DB clock, #661 signed day-epoch
 * restricted reader, and original complete paginated GH child-run history.
 *
 * Parent cannot call provider, write PG16, create an Action or approve paid
 * GO. The existing source one-GET child #662 still owns all paid admission,
 * original credit/STOP and exact private SOURCE packet verification.
 */
import pg from "pg";
import {readP6StoredPrivateReviewOnce} from "../server/lib/disruption/phase6StoredPrivateReviewReadOnce_v39.mjs";
import {readP6StableSourceTrust,selectP6DueSourceDays,makeP6StoredSourceChildInputs}
 from "../server/lib/disruption/phase6StoredSourceRuntimeTrust_v39.mjs";
import {hydrateAndInspectP6DayEpochOriginalSemanticsReadOnly}
 from "../server/lib/disruption/phase6DayEpochOriginalSemanticHandoff_v39.mjs";
import {auditP5UpcomingSourceQueue}
 from "../server/lib/disruption/phase5SourceUpcomingDueQueueReadonly_v39.ts";
import {makeP5Stage28DedicatedRolePool,P5_STAGE28_GROUPS}
 from "../server/lib/disruption/phase5Stage28DedicatedRolePool_v39.ts";
import {readP5CompleteGithubWorkflowHistory}
 from "../server/lib/disruption/phase5GithubCompleteWorkflowHistory_v39.ts";
import {requireHostedDay8PausedScope,scopeHostedDay8SourceObservation,DAY8_SOURCE_REVIEW_WAKE_CONFIRM} from "./v39_phase6_day08_plan_preflight.mjs";
import {reviewP6PrivateDaySourceDueParentNoDispatch,P6_STORED_SOURCE_CAPACITY}
 from "../server/lib/disruption/phase6PrivateSourceDayEpochDueParentReview_v39.ts";

export const P6_PRIVATE_SOURCE_REAL_RO_SCHEMA=
 "v39.phase6.source-parent-real-signed-day-epoch-ro-no-provider-no-dispatch.v1";
const SHA=/^[a-f0-9]{64}$/,CODE=/^[a-f0-9]{40}$/;
const CONFIRM="READ_ONLY_AUTHENTIC_PRIVATE_DAY_SOURCE_NO_PROVIDER_NO_DISPATCH";
const fail=c=>{throw Error("HOLD_P6_PRIVATE_SOURCE_PARENT_RO_"+c);};
const utf8=(value,limit,name)=>{
 if(typeof value!=="string"||value.length<8||
    value.length>limit*2||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))
  fail("INVALID_"+name+"_BASE64");
 const buf=Buffer.from(value,"base64");
 if(buf.length<8||buf.length>limit||
    buf.toString("base64")!==value)
  fail("INVALID_"+name+"_BASE64");
 return buf.toString("utf8");
};
const exactKeys=(x,keys)=>x&&typeof x==="object"&&!Array.isArray(x)&&
 Object.keys(x).sort().join("|")===keys.slice().sort().join("|");
function scopedURL(raw,user,which){
 let u;
 try{u=new URL(raw??"");}catch{fail("NO_"+which+"_PG_URL");}
 const params=new Set(["sslmode","channel_binding"]);
 if(!["postgresql:","postgres:"].includes(u.protocol)||
    decodeURIComponent(u.username)!==user||!u.password||
    !u.hostname.endsWith(".neon.tech")||
    u.pathname!=="/neondb"||u.hash||
    (u.port!==""&&u.port!=="5432")||
    u.searchParams.getAll("sslmode").length!==1||
    u.searchParams.get("sslmode")!=="require"||
    u.searchParams.has("channel_binding")&&(
      u.searchParams.getAll("channel_binding").length!==1||
      u.searchParams.get("channel_binding")!=="require")||
    [...u.searchParams.keys()].some(k=>!params.has(k)))
  fail("WRONG_TLS_RESTRICTED_"+which+"_DB_ROLE");
 return raw;
}
const canonicalUTC=x=>typeof x==="string"&&
 /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x)&&
 Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
export function admitP6RealPrivateSourceParentReadOnly(env){
 const hostedRelayWake=env?.GITHUB_EVENT_NAME==="workflow_dispatch"&&
  env.P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM===DAY8_SOURCE_REVIEW_WAKE_CONFIRM;
 // A grouped wake is never a generic manual-read or paid-parent admission.
 if(hostedRelayWake)requireHostedDay8PausedScope(env,{allowSourceReviewWake:true});
 if(!env||env.GITHUB_ACTIONS!=="true"||
    env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||
    env.GITHUB_REF!=="refs/heads/main"||
    !["schedule","workflow_dispatch"].includes(env.GITHUB_EVENT_NAME)||
    env.GITHUB_RUN_ATTEMPT!=="1"||
    !CODE.test(env.GITHUB_SHA??"")||
    !p6ReviewedPolicyMatchesRuntime(env,env.P6_PRIVATE_SOURCE_PARENT_RO_MAIN_SHA)||
    env.P6_PRIVATE_SOURCE_PARENT_RO_OWNER_APPROVED!=="1"||
    (env.GITHUB_EVENT_NAME==="schedule"?
     env.P6_PRIVATE_SOURCE_PARENT_RO_ENABLED!=="true":
     (env.P6_PRIVATE_SOURCE_PARENT_RO_CONFIRM!==CONFIRM&&!hostedRelayWake))||
    env.ADB_AUTO_COLLECT!=="0"||
    env.V39_PHASE6_PROCESS_ARMED!=="0"||
    env.V39_PHASE6_OWNER_APPROVED!=="0"||
    [
     env.AERODATABOX_API_KEY,env.AERODATABOX_WEBHOOK_SECRET,
     env.RAPIDAPI_KEY,env.DATABASE_URL,env.V39_DATABASE_RUNTIME_URL,
     env.P5_V39_PRE_DATABASE_URL,env.P5_V39_PREPARE_DATABASE_URL,
     env.P5_V39_OTHER_REST_REVIEW_DATABASE_URL,
     env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL
    ].some(x=>x!==""&&x!==undefined)||
    typeof env.GITHUB_TOKEN!=="string"||env.GITHUB_TOKEN.length<20||
    ![env.V39_P5_MANIFEST_SHA256,env.V39_P5_RELEASE_SHA256,
      env.V39_P5_RIGHTS_SHA256,
      env.V39_P5_PROVIDER_CONTRACT_SHA256].every(x=>SHA.test(x??"")))
  fail("NOT_MAIN_OWNER_STOP_NO_PROVIDER_REVIEW_ONLY");
 const source=scopedURL(env.V39_P5_SOURCE_DATABASE_URL,
    "phase5_p5_source_login_20261108","ORIGINAL_SOURCE");
 const mode=env.P6_PRIVATE_SOURCE_REVIEW_MODE||"static";
 if(!["static","stored"].includes(mode))fail("UNKNOWN_REVIEW_MODE");
 if(mode==="stored"){
  if(env.P6_PRIVATE_SOURCE_PARENT_RO_DAY_REVIEWS_BASE64)
   fail("STORED_AND_STATIC_REVIEW_MUST_NOT_MIX");
  const trust=readP6StableSourceTrust(env);
  const reader=scopedURL(env.P6_PRIVATE_READER_DATABASE_URL,
   trust.expectedReaderSessionLogin,"PRIVATE_READONLY");
  const receipt={schema:P6_PRIVATE_SOURCE_REAL_RO_SCHEMA,mainSha:env.GITHUB_SHA,
   reviewMode:"stored",reviewedSignedDayCount:0,
   scope:{expectedManifestSha256:env.V39_P5_MANIFEST_SHA256,
    expectedReleaseSha256:env.V39_P5_RELEASE_SHA256,
    expectedRightsSha256:env.V39_P5_RIGHTS_SHA256,
    expectedProviderContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,
    expectedSourceRole:P5_STAGE28_GROUPS.source}};
  Object.defineProperties(receipt,{
   sourceUrl:{enumerable:false,value:source},readerUrl:{enumerable:false,value:reader},
   trust:{enumerable:false,value:trust},ghToken:{enumerable:false,value:env.GITHUB_TOKEN}
  });
  return Object.freeze(receipt);
 }
 if(env.P6_PRIVATE_SOURCE_STABLE_TRUST_BASE64)
  fail("STORED_AND_STATIC_REVIEW_MUST_NOT_MIX");
 const bundleRaw=utf8(
  env.P6_PRIVATE_SOURCE_PARENT_RO_DAY_REVIEWS_BASE64,
  60000,"INDEPENDENT_DAY_REVIEWS");
 let reviews;
 try{reviews=JSON.parse(bundleRaw);}
 catch{fail("NONJSON_INDEPENDENT_DAY_REVIEWS");}
 if(!Array.isArray(reviews)||reviews.length<1||reviews.length>2)
  fail("NO_BOUNDED_PROSPECTIVE_REVIEWED_STUDY_DAYS");
 let readerLogin=null;
 const usedDays=new Set();
 for(const b of reviews){
  if(!exactKeys(b,["pins","wire","publicKeyPem"])||
     typeof b.publicKeyPem!=="string"||
     !b.publicKeyPem.startsWith("-----BEGIN PUBLIC KEY-----")||
     !b.publicKeyPem.includes("-----END PUBLIC KEY-----")||
     !exactKeys(b.wire,["review","signatureBase64"])||
     !exactKeys(b.pins,[
      "independentExternalReviewerSignaturePinsApproved",
      "privateDayIndexReadOnlyApproved","existingPaidGithubDispatchApproved",
      "expectedReaderSessionLogin","expectedRunDayIndex",
      "expectedIndexRevision","expectedIndexSha256",
      "expectedPreviousIndexSha256","expectedReviewedCodeSha",
      "expectedManifestSha256","expectedCalendarSha256",
      "expectedReleaseSha256","expectedRightsSha256",
      "expectedExternalReviewEvidenceSha256",
      "expectedReviewerPublicKeyFingerprintSha256"
     ])||
     b.pins.independentExternalReviewerSignaturePinsApproved!==true||
     b.pins.privateDayIndexReadOnlyApproved!==true||
     b.pins.existingPaidGithubDispatchApproved!==false||
     !Number.isSafeInteger(b.pins.expectedRunDayIndex)||
     b.pins.expectedRunDayIndex<1||b.pins.expectedRunDayIndex>31||
     usedDays.has(b.pins.expectedRunDayIndex)||
     !p6ReviewedPolicyMatchesRuntime(env,b.pins.expectedReviewedCodeSha)||
     b.pins.expectedManifestSha256!==env.V39_P5_MANIFEST_SHA256||
     b.pins.expectedReleaseSha256!==env.V39_P5_RELEASE_SHA256||
     b.pins.expectedRightsSha256!==env.V39_P5_RIGHTS_SHA256||
     ![b.pins.expectedIndexSha256,b.pins.expectedCalendarSha256,
      b.pins.expectedExternalReviewEvidenceSha256,
      b.pins.expectedReviewerPublicKeyFingerprintSha256].every(x=>
       SHA.test(x??""))||
     (b.pins.expectedIndexRevision===1?
      b.pins.expectedPreviousIndexSha256!==null:
      !SHA.test(b.pins.expectedPreviousIndexSha256??""))||
     !Number.isSafeInteger(b.pins.expectedIndexRevision)||
     b.pins.expectedIndexRevision<1||b.pins.expectedIndexRevision>1024||
     b.wire.review?.runDayIndex!==b.pins.expectedRunDayIndex||
     b.wire.review?.indexRevision!==b.pins.expectedIndexRevision||
     !canonicalUTC(b.wire.review?.reviewedAtUtc??"")||
     !canonicalUTC(b.wire.review?.validUntilUtc??"")||
     !canonicalUTC(b.wire.review?.retentionNotAfterUtc??""))
   fail("DRIFTED_DAY_ED25519_REVIEW_SOURCE_SCOPE");
  usedDays.add(b.pins.expectedRunDayIndex);
  if(readerLogin===null)readerLogin=b.pins.expectedReaderSessionLogin;
  if(readerLogin!==b.pins.expectedReaderSessionLogin)
   fail("MULTIPLE_READER_CREDENTIALS_FOR_ONE_JOB");
 }
 if(typeof readerLogin!=="string"||
    !/^phase6_private_reader_login_[a-z0-9_]{6,50}$/.test(readerLogin))
  fail("REVIEWED_PRIVATE_READER_LOGIN_MISSING");
 const reader=scopedURL(env.P6_PRIVATE_READER_DATABASE_URL,
    readerLogin,"PRIVATE_READONLY");
 const receipt={
  schema:P6_PRIVATE_SOURCE_REAL_RO_SCHEMA,
  mainSha:env.GITHUB_SHA,
  reviewedSignedDayCount:reviews.length,
  scope:{
   expectedManifestSha256:env.V39_P5_MANIFEST_SHA256,
   expectedReleaseSha256:env.V39_P5_RELEASE_SHA256,
   expectedRightsSha256:env.V39_P5_RIGHTS_SHA256,
   expectedProviderContractSha256:env.V39_P5_PROVIDER_CONTRACT_SHA256,
   expectedSourceRole:P5_STAGE28_GROUPS.source
  }
 };
 // Never expose DB URLs, GH token or private signed review wires to logging.
 Object.defineProperties(receipt,{
  sourceUrl:{enumerable:false,value:source},
  readerUrl:{enumerable:false,value:reader},
  reviews:{enumerable:false,value:reviews},
  ghToken:{enumerable:false,value:env.GITHUB_TOKEN}
 });
 return Object.freeze(receipt);
}

/**
 * Only a confirmed absent CURRENT_DAY row is ordinary unavailable data.
 * All other failures (wrong signature/role, DB connectivity, mixed day,
 * stale revision, incomplete registry) must propagate, not be hidden.
 */
export async function readP6SelectedStoredSourceDays(dayIndices,readReview,hydrate){
 if(!Array.isArray(dayIndices)||dayIndices.length<1||dayIndices.length>2||
    new Set(dayIndices).size!==dayIndices.length||
    dayIndices.some(d=>!Number.isSafeInteger(d)||d<1||d>31))
  fail("INVALID_SELECTED_DAY_SET");
 const days=[],unavailableDayIndices=[];
 for(const d of dayIndices){
  let b;
  try{b=await readReview(d);}
  catch(e){
   if(e?.message!=="HOLD_P6_STORED_REVIEW_CURRENT_DAY_NOT_PUBLISHED_OR_RETAINED")
    throw e;
   unavailableDayIndices.push(d);continue;
  }
  const hydrated=await hydrate(b);
  if(hydrated?.redactedSummary?.runDayIndex!==d)
   fail("HYDRATED_DAY_SELECTOR_DRIFT");
  days.push(hydrated);
 }
 return{days,unavailableDayIndices};
}
/** Offline tests may inject data sources; real GH entrypoint never does. */
export async function runP6RealPrivateSourceParentReadOnly(
 env,options={}
){
 const ctx=admitP6RealPrivateSourceParentReadOnly(env);
 const storedCapacityProfile=options.storedCapacityProfile===true;
 const deferChildHistoryToDispatcher=options.deferChildHistoryToDispatcher===true;
 if(deferChildHistoryToDispatcher&&!storedCapacityProfile)fail("DEFERRED_CHILD_HISTORY_REQUIRES_STORED_CAPACITY_PROFILE");
 const hostedDay8=Boolean(env.P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA);
 if(hostedDay8){
  requireHostedDay8PausedScope(env,{allowSourceReviewWake:!storedCapacityProfile});
  // This route is an independent read-only observation, never the ordinary
  // paid parent or its known-no-physical-start retry profile.
  if(ctx.reviewMode!=="stored"||storedCapacityProfile||ctx.trust?.calendarSha256!==env.V39_P5_CALENDAR_HASH)fail("HOSTED_DAY8_READONLY_SCOPE");
 }
 if(storedCapacityProfile&&ctx.reviewMode!=="stored")fail("CAPACITY_PROFILE_REQUIRES_STORED_MODE");
 const readSource=options.readSource??(async()=>{
  const pool=new pg.Pool({
   connectionString:ctx.sourceUrl,max:1,
   connectionTimeoutMillis:8000,idleTimeoutMillis:1000
  });
  try{
   const scoped=makeP5Stage28DedicatedRolePool(pool,{
    group:"source",
    reviewedDedicatedLogin:"phase5_p5_source_login_20261108",
    forbiddenApplicationLogin:"phase5_p30_prepare_login_20261107"
   });
   const scan=await auditP5UpcomingSourceQueue(scoped,ctx.scope);
   return{
    schema:"v39.phase5.github-upcoming-source-queue-observer.v1",
    checkedAtDatabaseUtc:scan.dbClockUtc,
    manifestSha256:scan.manifestSha256,
    observedQueries:scan.observedQueries,
    providerCalls:0,databaseWrites:0,externalGithubDispatches:0,
    signedDaySourceBatch:null,signedPacketHandoff:null,
    candidates:scan.candidates
   };
  }finally{await pool.end();}
 });
 const readDays=options.readDays??(async(_ctx,selection)=>{
  const c=new pg.Client({
   connectionString:ctx.readerUrl,connectionTimeoutMillis:8000,
   query_timeout:25000
  });
  await c.connect();
  try{
   await c.query("SET ROLE phase6_private_frozen_reader_v39");
   const hydrate=b=>hydrateAndInspectP6DayEpochOriginalSemanticsReadOnly({
     client:c,pins:b.pins,wire:b.wire,publicKeyPem:b.publicKeyPem,
     scope:{privateDayRegistryReadOnlyApproved:true,
      existingPaidDispatchApproved:false,
      requireCurrentRevisionForPlanning:true}
    });
   if(ctx.reviewMode==="stored")
    return await readP6SelectedStoredSourceDays(selection.dayIndices,
     day=>readP6StoredPrivateReviewOnce({client:c,trust:ctx.trust,
      scope:{privateStoredReviewReadOnlyApproved:true,existingPaidDispatchApproved:false},
      selector:{kind:"CURRENT_DAY",runDayIndex:day}}),hydrate);
   const all=[];
   for(const b of ctx.reviews)all.push(await hydrate(b));
   return all;
  }finally{await c.end();}
 });
 const readHistory=options.readHistory??(async scan=>{
  const now=new Date(scan.checkedAtDatabaseUtc).getTime();
  if(!Number.isFinite(now))fail("INVALID_REAL_SOURCE_DB_CLOCK");
  const left=new Date(now-3*3600000).toISOString();
  const right=new Date(now+60000).toISOString();
  const url="https://api.github.com/repos/HKcode22/ReplitTranvr/actions/workflows/"+
   "phase5-one-signed-day-source-child-dispatch.yml/runs"+
   "?event=workflow_dispatch&per_page=100&created="+
   encodeURIComponent(left+".."+right);
  return readP5CompleteGithubWorkflowHistory(url,fetch,{
   Accept:"application/vnd.github+json",
   Authorization:"Bearer "+ctx.ghToken,
   "X-GitHub-Api-Version":"2022-11-28"
  });
 });
 try{
  // Two different unprivileged PG16 sessions. No provider key is present.
  const fullScan=await readSource(ctx);
  const hosted=hostedDay8?scopeHostedDay8SourceObservation(fullScan):null;
  const scan=hosted?.scan??fullScan,hostedEvidence=hosted?.evidence??{};
  const selection=ctx.reviewMode==="stored"?selectP6DueSourceDays(scan,storedCapacityProfile?P6_STORED_SOURCE_CAPACITY.maxLeadMinutes:105):null;
  if(selection&&scan.manifestSha256!==ctx.scope.expectedManifestSha256)
   fail("ORIGINAL_SOURCE_MANIFEST_DRIFT");
  if(selection&&selection.dayIndices.length===0)
   return Object.freeze({schema:P6_PRIVATE_SOURCE_REAL_RO_SCHEMA,
    status:"NO_DUE_SOURCE_DAYS_NO_PRIVATE_READ_OR_DISPATCH",...hostedEvidence,
    observedActualSourceQueueQueries:scan.observedQueries,
    observedSourceDatabaseClockUtc:scan.checkedAtDatabaseUtc,
    candidateCount:0,deferredDueDayCount:0,providerCalls:0,databaseWrites:0,
    githubDispatches:0,completeGHChildRunHistoryConsulted:false,paidPhase6Go:false});
  const result=await readDays(ctx,selection);
  const days=selection?result?.days:result;
  const unavailable=selection?result?.unavailableDayIndices:[];
  if(selection){
   if(!Array.isArray(days)||!Array.isArray(unavailable))
    fail("NOT_REVIEWED_SELECTED_DAY_OUTCOMES");
   const resolved=[...days.map(x=>x?.redactedSummary?.runDayIndex),...unavailable];
   if(resolved.length!==selection.dayIndices.length||
      new Set(resolved).size!==resolved.length||
      resolved.some(d=>!selection.dayIndices.includes(d)))
    fail("NOT_EXACT_SELECTED_DUE_DAYS");
   if(days.length===0)
    return Object.freeze({schema:P6_PRIVATE_SOURCE_REAL_RO_SCHEMA,
     status:"SELECTED_SOURCE_DAY_REVIEWS_UNAVAILABLE_NO_DISPATCH",...hostedEvidence,
     storedReviewMode:true,observedActualSourceQueueQueries:scan.observedQueries,
     observedSourceDatabaseClockUtc:scan.checkedAtDatabaseUtc,
     candidateCount:0,unavailableSelectedDayCount:unavailable.length,
     unavailableSelectedDueQueryCount:scan.candidates.filter(x=>
      unavailable.includes(x.runDayIndex)&&x.status==="DUE_SOON_REVIEW_REQUIRED_NO_PAID_DISPATCH").length,
     deferredDueDayCount:selection.deferredDueDayCount,providerCalls:0,databaseWrites:0,
     githubDispatches:0,completeGHChildRunHistoryConsulted:false,paidPhase6Go:false});
  }
  // Standalone and hosted reviewers retain complete history. The stored
  // dispatcher reconciles its own full signed roster after parent certainty.
  const fullHistory=deferChildHistoryToDispatcher?null:await readHistory(scan,ctx);
  const history=storedCapacityProfile&&fullHistory!==null?await excludeP6KnownNoPhysicalStartSubmissions(fullHistory,env,fetch,{Accept:"application/vnd.github+json",Authorization:"Bearer "+ctx.ghToken,"X-GitHub-Api-Version":"2022-11-28"},new Set(scan.candidates.filter(x=>selection?.dayIndices.includes(x.runDayIndex)&&x.status==="DUE_SOON_REVIEW_REQUIRED_NO_PAID_DISPATCH").map(x=>x.queryDigestSha256))):fullHistory;
  const planned=reviewP6PrivateDaySourceDueParentNoDispatch({
   days,sourceObserver:scan,history,
   expectedManifestSha256:ctx.scope.expectedManifestSha256,
   expectedMainSha:ctx.trust?.reviewedCodeSha??ctx.mainSha,storedCapacityProfile,deferChildHistoryToDispatcher
  });
  if(planned.redactedSummary.providerCalls!==0||
     planned.redactedSummary.databaseWrites!==0||
     planned.redactedSummary.githubDispatches!==0||
     planned.redactedSummary.phase6PaidGo!==false)
   fail("UNSAFE_PRIVATE_SOURCE_PARENT_PLANNER");
  if(hostedDay8&&planned.privateChildProposals.length!==4)
   fail("HOSTED_DAY8_COMPLETE_FOUR_SIGNED_UNSUBMITTED_REQUIRED_NO_REPLAY");
  const out={...planned.redactedSummary,...hostedEvidence,
   ...(selection?{storedReviewMode:true,deferredDueDayCount:selection.deferredDueDayCount,
    unavailableSelectedDayCount:unavailable.length,
    unavailableSelectedDueQueryCount:scan.candidates.filter(x=>
      unavailable.includes(x.runDayIndex)&&x.status==="DUE_SOON_REVIEW_REQUIRED_NO_PAID_DISPATCH").length,
    observedSourceDatabaseClockUtc:scan.checkedAtDatabaseUtc}:{}),
   realPgQueriesReadWithOriginalSourceLogin:true,
   protectedDayEpochsReadWithSeparateReaderLogin:true,
   completeGHChildRunHistoryConsulted:!deferChildHistoryToDispatcher,
   actualGithubChildDispatch:false,
   privateSourceQueryContentsNotPrinted:true,
   paidPhase6Go:false
  };
  // An explicitly supplied in-process consumer can receive exact reviewed
  // candidates for the separate bounded coordinator. No CLI output, file,
  // dispatch or new authority is produced here. Order by original public
  // plan key, never a private digest-derived order, for durable slot custody.
  if(hostedDay8&&typeof options.onHostedDay8Candidates==="function"){
   const byDigest=new Map(scan.candidates.map(x=>[x.queryDigestSha256,x.queryKey]));
   const candidates=planned.privateChildProposals.map(p=>Object.freeze({queryKey:byDigest.get(p.queryDigestSha256),
    childInputs:makeP6StoredSourceChildInputs(p,days.find(d=>d.redactedSummary.runDayIndex===p.runDayIndex))}));
   if(candidates.some(x=>typeof x.queryKey!=="string")||new Set(candidates.map(x=>x.queryKey)).size!==4)fail("HOSTED_DAY8_EXACT_CANDIDATE_KEYS");
   options.onHostedDay8Candidates(Object.freeze(candidates),fullHistory);
  }
  // Later signed read-only observations are useful for readiness, but
  // MUST NOT become routable until a separate independently witnessed
  // continuation gate and durable one-use admission exist.
  if(selection&&(!hostedDay8||hostedEvidence.hostedDay8Horizon==="T-24h"))Object.defineProperty(out,"privateStoredChildInputProposals",{
   enumerable:false,writable:false,value:Object.freeze(planned.privateChildProposals.map(p=>
    makeP6StoredSourceChildInputs(p,days.find(d=>d.redactedSummary.runDayIndex===p.runDayIndex))))
  });
  return Object.freeze(out);
 }catch{
  // Never print private path/query/provider JSON, DB credentials or failed
  // external fetch responses; fail closed on missing GitHub or PG evidence.
  fail("AUTHENTICATED_PRIVATE_SOURCE_QUEUE_OR_HISTORY_HOLD_REDACTED");
 }
}
if(process.env.P6_PRIVATE_SOURCE_PARENT_RO_ENTRYPOINT==="1"){
 runP6RealPrivateSourceParentReadOnly(process.env)
  .then(s=>console.log(JSON.stringify(s)))
  .catch(()=>{
   console.error("HOLD_P6_PRIVATE_SOURCE_PARENT_RO_NO_PROVIDER_NO_GO_REDACTED");
   process.exitCode=2;
  });
}
