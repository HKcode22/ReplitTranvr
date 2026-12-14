import {p6ReviewedPolicyMatchesRuntime} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
/** STOP-default nonpaid producer. Existing private roles and actual PRE
 * source metadata, existing separate POST/day keys, no provider or GH
 * dispatch credentials. The existing POST parent/child alone dispatch/spend.
 */
import pg from "pg";
import {createHash,createPrivateKey} from "node:crypto";
import {pathToFileURL} from "node:url";
import {postDiagnostic} from "./v39_phase5b_source_diagnostics_v39.mjs";
import {readP6StablePostTrust} from "../server/lib/disruption/phase6StoredSourceRuntimeTrust_v39.mjs";
import {readP6T24ProtectedQueueTrust,checkedP6T24TlsUrl,readP6T24RoutingClock} from "./v39_phase6_private_t24_restartable_enrollment_v39.mjs";
import {loadP6PostWindows,selectP6PostDays} from "./v39_phase6_stored_post_child_dispatcher_v39.mjs";
import {verifyP6NativePostDelegation,scanP6CurrentPostWindowHints,runP6NativePostPublication,chooseP6ConditionalPostPlanningHints} from "../server/lib/disruption/phase6NativePostSignedPublication_v39.mjs";
import {makeP5Stage28DedicatedRolePool} from "../server/lib/disruption/phase5Stage28DedicatedRolePool_v39.ts";
const hold=s=>{throw Error("HOLD_P6_NATIVE_POST_PRODUCER_"+s);};
const H=/^[a-f0-9]{64}$/;
const sha=b=>createHash("sha256").update(b).digest("hex");
function decoded(raw,max){
 if(typeof raw!=="string"||raw.length<100||raw.length>Math.ceil(max*4/3)+4||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))hold("PROTECTED_BYTES_MISSING");
 const b=Buffer.from(raw,"base64");
 if(b.length>max||b.toString("base64")!==raw)hold("NONCANONICAL_PROTECTED_BYTES");return b;
}
function key(raw){const b=decoded(raw,8192);try{return createPrivateKey(b);}finally{b.fill(0);}}
export function isP6NativePostProducerTrigger(env){
 return env.GITHUB_EVENT_NAME==="schedule"? !env.P6_NATIVE_POST_PRODUCER_CONFIRM:
  env.GITHUB_EVENT_NAME==="workflow_dispatch"&&env.P6_NATIVE_POST_PRODUCER_CONFIRM==="PUBLISH_CURRENT_SIGNED_POST_WINDOWS_NO_PROVIDER";
}
export function admitP6NativePostProducer(env,read){
 if(env.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||
    env.GITHUB_REF!=="refs/heads/main"||!isP6NativePostProducerTrigger(env)||env.GITHUB_RUN_ATTEMPT!=="1"||
    !/^[a-f0-9]{40}$/.test(env.GITHUB_SHA??"")||!p6ReviewedPolicyMatchesRuntime(env,env.V39_P5_POST_APPROVED_CODE_SHA)||
    !/^[0-9]{5,25}$/.test(env.GITHUB_RUN_ID??"")||
    env.P6_NATIVE_POST_PRODUCER_ENABLED!=="1"||env.P6_NATIVE_POST_PRODUCER_APPROVED!=="1"||
    env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0"||env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
    env.P5_POST_AUTO_DISPATCH_ENABLED==="true"||env.P6_PRIVATE_POST_OUTCOME_TAIL_HOURS!=="48"||
    ["V39_PHASE5_FREEZE_SIGNED","V39_PHASE5_SOURCE_RIGHTS_APPROVED","V39_P5_SEVEN_REST_BUDGET_SIGNED",
     "V39_P5_POST_OWNER_APPROVED","V39_P5_POST_INDEPENDENT_REST_ROLES_APPROVED"].some(k=>env[k]!=="1")||
    ["AERODATABOX_API_KEY","AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","DATABASE_URL","V39_DATABASE_RUNTIME_URL",
     "P5_V39_PRE_DATABASE_URL","P5_V39_PREPARE_DATABASE_URL","P5_V39_T24_WITNESS_DATABASE_URL",
     "P5_V39_OTHER_REST_REVIEW_DATABASE_URL","P5_V39_OTHER_REST_RESERVE_DATABASE_URL","P6_PRIVATE_LATER_REVIEWER_KEY_BASE64",
     "P6_PRIVATE_T24_CUSTODY_REVIEWER_KEY_BASE64","GITHUB_TOKEN"].some(k=>Boolean(env[k])))
  hold("SEPARATE_NONPAID_PRODUCER_APPROVAL_REQUIRED");
 const trust=readP6StablePostTrust(env),t24Trust=readP6T24ProtectedQueueTrust(env);
 const policyBytes=decoded(env.P6_NATIVE_POST_POLICY_BASE64,35000),expectedPolicySha256=env.P6_NATIVE_POST_POLICY_SHA256;
 if(!H.test(expectedPolicySha256??"")||sha(policyBytes)!==expectedPolicySha256)hold("POST_POLICY_HASH_DRIFT");
 const authority={policyBytes,expectedPolicySha256,postReviewerKey:key(env.P6_PRIVATE_POST_REVIEWER_KEY_BASE64),
  dayReviewerKey:key(env.P6_PRIVATE_DAY_REVIEWER_KEY_BASE64),independentDelegatedPostAndDayAppendApproved:true,noProviderCredentialsInReviewer:true};
 const p=verifyP6NativePostDelegation(trust,authority);
 if(p.reviewedFrameSha256!==env.V39_P5_FRAME_HASH||p.reviewedFrameSha256!==t24Trust.expectedFrameSha256||
    p.reviewedProviderContractSha256!==env.V39_P5_POST_PROVIDER_CONTRACT_SHA256||
    p.reviewedProviderPriceSha256!==env.V39_P5_POST_PRICE_SHA256||p.reviewedCategoryBudgetSha256!==env.V39_P5_POST_CATEGORY_BUDGET_SHA256||
    t24Trust.expectedT24ReviewerFingerprintSha256===trust.postReviewerFingerprintSha256)
  hold("APPROVED_POST_RELEASE_PINS_DRIFT");
 const reader=checkedP6T24TlsUrl(env.P6_PRIVATE_READER_DATABASE_URL,trust.expectedReaderSessionLogin);
 const source=checkedP6T24TlsUrl(env.V39_P5_SOURCE_DATABASE_URL,"phase5_p5_source_login_20261108",reader);
 const publisher=checkedP6T24TlsUrl(env.P6_PRIVATE_PUBLISHER_DATABASE_URL,p.expectedPublisherSessionLogin,reader);
 if(new Set([reader.username,source.username,publisher.username]).size!==3||
    reader.hostname.split(".")[0].endsWith("-pooler")||publisher.hostname.split(".")[0].endsWith("-pooler"))
  hold("DISTINCT_DIRECT_PRIVATE_ROLE_SESSIONS_REQUIRED");
 const calendar=loadP6PostWindows(env,trust,read);
 if(Date.parse(p.validFromUtc)>calendar.days[0].start||Date.parse(p.validUntilUtc)<Math.max(...calendar.days.map(d=>d.end)))
  hold("POST_POLICY_DOES_NOT_COVER_STUDY_OUTCOME_TAIL");
 return {trust,t24Trust,authority,calendar};
}
/** Publication alone has a narrower prospective horizon than the existing
 * 48h paid-parent review tail. The calendar was authenticated by
 * loadP6PostWindows and the exact native delegation by the existing
 * admission function. No signed route is removed, no expired bytes read,
 * and no claim of lawful closure, historical completeness or idle parent
 * follows from this metadata-only necessary-condition screen.
 */
export function selectP6ProspectivePostPublicationDays(calendar,clock,nativePolicy,conditionalPublicationAdmitted){
 const now=Date.parse(clock),followup=nativePolicy?.followupAfterPartitionEndSeconds,
  dispatch=nativePolicy?.dispatchWindowSeconds;
 if(!Number.isFinite(now)||new Date(now).toISOString()!==clock||
    !Number.isSafeInteger(followup)||followup<0||!Number.isSafeInteger(dispatch)||dispatch<1||dispatch>1800||
    followup+dispatch>172800||typeof conditionalPublicationAdmitted!=="boolean")hold("PROSPECTIVE_DAY_GEOMETRY");
 const parentDays=selectP6PostDays(calendar,clock),selected=[],elapsed=[];
 // The producer previously inherited the paid parent's lower bound
 // (service start). For conditional T+2h, the already existing three-hour
 // publication lookahead begins 75 minutes before the earliest service.
 // Consider only prospective authenticated calendar days whose exact
 // earliest possible publication fits that SAME horizon. No paid parent
 // routing, dispatch window, task admission or retention change.
 const active=new Set(parentDays.map(d=>d.day)),lookahead=10800000;
 for(const d of calendar.days){
  if(!active.has(d.day)&&d.start<=now)continue;
  // loadP6PostWindows defines end as the latest authenticated service
  // partition end PLUS the reviewed 48h parent tail. Native producer
  // requires start>clock+120s. Conditional W is T+2h, with T strictly
  // inside the original service partition; prearm needs W>clock+1020s.
  const serviceEnd=d.end-172800000;
  if(!Number.isSafeInteger(d.start)||!Number.isSafeInteger(serviceEnd)||serviceEnd<=d.start||serviceEnd>d.start+21600000||
     !Number.isSafeInteger(d.firstPartitionEnd)||d.firstPartitionEnd<=d.start||d.firstPartitionEnd>serviceEnd)
   hold("PROSPECTIVE_DAY_GEOMETRY");
  const possibleNative=serviceEnd+followup*1000>now+120000;
  const possibleConditional=conditionalPublicationAdmitted&&serviceEnd-1+7200000>=now+1020001;
  if(active.has(d.day)){
   if(possibleNative||possibleConditional)selected.push(d.day);else elapsed.push(d.day);
  }else{
   const nativeLookahead=possibleNative&&d.firstPartitionEnd+followup*1000<=now+lookahead;
   const conditionalLookahead=possibleConditional&&d.start+7200000-900000<=now+lookahead;
   if(nativeLookahead||conditionalLookahead)selected.push(d.day);
  }
 }
 if(selected.length>4)hold("MORE_THAN_FOUR_PROSPECTIVE_PUBLICATION_DAYS");
 return Object.freeze({selectedDayIndices:Object.freeze(selected),
  elapsedProspectivePublicationDayIndices:Object.freeze(elapsed),
  historicalCustodyNotProved:true,parentOutcomeTailUnchanged:true});
}

/** One producer per scheduler tick. Never retry an uncertain writer. A
 * later tick begins with fresh actual readback and can recover an existing
 * signed packet, not reinsert it. Ordinary absent evidence stays local. */
export async function executeP6PostProducerTick(scan,runOne,monotonic=()=>performance.now(),budgetMs=240000){
 if(scan?.status!=="BOUNDED_POST_WINDOW_HINT_SELECTION"||scan.providerCalls!==0||scan.phase6PaidGo!==false||
    Object.getOwnPropertyDescriptor(scan,"privateWindows")?.enumerable!==false||
    !Array.isArray(scan.privateWindows)||scan.privateWindows.length>4||typeof runOne!=="function"||
    !Number.isFinite(budgetMs)||budgetMs<0||budgetMs>240000)
  hold("UNBOUNDED_WINDOW_TICK");
 const started=monotonic();let attemptedWindows=0,attemptedQueries=0,verified=0,recovered=0,already=0,noEligible=0,deferred=0;
 const ordinary=new Set(["NO_ACTUAL_RETAINED_BOUND_PRE_FOR_POST","BOUND_PRE_EXPIRES_BEFORE_POST_DISPATCH_WINDOW",
  "POST_ANCHOR_NO_LONGER_ELIGIBLE","POST_CANDIDATE_PAGE_BOUND_DEFERRED","POST_PROSPECTIVE_WINDOW_TOO_CLOSE",
  "POST_WINDOW_NOT_PROSPECTIVE_NO_BACKFILL","POST_RETENTION_OR_EXISTING_ROUTE_WINDOW_CONFLICT",
  "POST_DAY_INDEX_CAPACITY_DEFERRED","POST_WINDOW_CROSSES_UTC_CHARGE_DAY_REVIEW_REQUIRED"]);
 // Validate the complete bounded schedule before the first possible write.
 // Give each selected physical window its best hint before any fallback.
 // Preserve window order within each pass; never retry an uncertain write.
 const windows=scan.privateWindows.map(g=>{
  if(!Array.isArray(g.hints)||g.hints.length<1||g.hints.length>3)hold("UNBOUNDED_WINDOW_HINTS");
  return {hints:g.hints,done:false};
 });
 for(let pass=0;pass<3;pass++){
  for(const w of windows){
   if(w.done||pass>=w.hints.length||monotonic()-started>=budgetMs)continue;
   if(pass===0)attemptedWindows++;
   attemptedQueries++;
   const result=await runOne(w.hints[pass]);
   if(result?.providerCalls!==0||result.phase6PaidGo!==false)hold("PRODUCER_RETURNED_UNEXPECTED_SCOPE");
   if(result.status==="NATIVE_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO"){
    verified++;if(result.existingPacketRecoveredWithoutReinsert)recovered++;w.done=true;continue;
   }
   if(["POST_PHYSICAL_REQUEST_ALREADY_INDEXED_NO_REPLAY","POST_PHYSICAL_REQUEST_EXISTS_OTHER_DAY_NO_REPLAY",
       "POST_PHYSICAL_REQUEST_ALREADY_EXPIRED_NO_REPLAY","EXISTING_POST_ANCHOR_NO_LONGER_ELIGIBLE_NO_REPLAY"].includes(result.status)){
    already++;w.done=true;continue;
   }
   if(!ordinary.has(result.status))hold("UNRECOGNIZED_POST_PRODUCER_RESULT_NO_REPLAY");
   if(pass===w.hints.length-1){noEligible++;w.done=true;}
  }
 }
 deferred=windows.filter(w=>!w.done).length;
 return {status:"BOUNDED_NATIVE_POST_PRODUCER_TICK_COMPLETE_NO_GO",attemptedWindows,attemptedQueries,verified,recovered,already,noEligible,
  deferred:deferred+scan.deferredWindowCount,missingDays:scan.missingDays,missingDayIndices:scan.missingDayIndices??[],sourceLifetimeInsufficient:scan.sourceLifetimeInsufficient,signedDayLifetimeInsufficient:scan.signedDayLifetimeInsufficient,
  conditionalT6QueryHintCount:scan.conditionalT6QueryHintCount??0,conditionalT6SnapshotHintCount:scan.conditionalT6SnapshotHintCount??0,
  conditionalHintsNotAutomaticAdmission:true,providerCalls:0,paidReservations:0,phase6PaidGo:false};
}
/** Separate STOP-default approval for AUTOMATIC NONPAID publication only.
 * The reviewed conditional policy still forbids automatic paid dispatch. */
export function admitP6ConditionalPostAutoPublication(env,{allowUnavailable=false}={}){
 const flag=env.P6_CONDITIONAL_POST_AUTO_PUBLICATION_APPROVED??"";
 if(flag===""||flag==="0")return false;
 if(flag!=="1"||
    env.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||env.GITHUB_REF!=="refs/heads/main"||
    env.GITHUB_WORKFLOW_REF!=="HKcode22/ReplitTranvr/.github/workflows/phase5-source-upcoming-queue-main-scheduled-readonly.yml@refs/heads/main"||
    env.GITHUB_RUN_ATTEMPT!=="1"||!isP6NativePostProducerTrigger(env)||
    !/^[a-f0-9]{40}$/.test(env.GITHUB_SHA??"")||env.P6_PHASE5B_RUNTIME_EXECUTABLE_SHA!==env.GITHUB_SHA||
    env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0"||env.P5_POST_AUTO_DISPATCH_ENABLED==="true"||
    [env.AERODATABOX_API_KEY,env.RAPIDAPI_KEY,env.DATABASE_URL,env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL,env.GITHUB_TOKEN].some(Boolean))
  hold("CONDITIONAL_AUTO_NONPAID_SCOPE");
 const receipts=env.P6_CONDITIONAL_POST_RECEIPTS_APPROVED??"",commitment=env.P6_CONDITIONAL_POST_POLICY_COMMITMENT_SHA256??"";
 // A missing optional commissioning prerequisite is not a shared native
 // producer failure. Malformed nonempty values and all common runtime,
 // credential, paid-arm and dispatch checks still refuse the tick.
 if(receipts!=="1"||!H.test(commitment)){
  if(allowUnavailable===true&&["","0","1"].includes(receipts)&&(commitment===""||H.test(commitment)))return false;
  hold("CONDITIONAL_AUTO_NONPAID_SCOPE");
 }
 return true;
}
/** Continue only a typed, positively classified PRE-write candidate hold.
 * An unexpected error or unknown writer acknowledgement aborts the tick. */
export async function executeP6ConditionalPostProducerTick(plan,publish,isUnavailable,monotonic=()=>performance.now()){
 if(plan?.status!=="CONDITIONAL_POST_METADATA_PLANNING_NO_GO"||plan.providerCalls!==0||plan.paidReservations!==0||plan.phase6PaidGo!==false||
    Object.getOwnPropertyDescriptor(plan,"privateSelected")?.enumerable!==false||!Array.isArray(plan.privateSelected)||plan.privateSelected.length>3||
    typeof publish!=="function"||typeof isUnavailable!=="function")hold("CONDITIONAL_AUTO_PLAN_SCOPE");
 const start=monotonic();let attempted=0,unavailable=0,verified=0;
 for(const h of plan.privateSelected){
  if(monotonic()-start>=120000)break;
  attempted++;
  let result;
  try{result=await publish(h);}catch(e){if(!isUnavailable(e))throw e;unavailable++;continue;}
  if(result?.providerCalls!==0||result.paidReservations!==0||result.phase6PaidGo!==false)hold("CONDITIONAL_AUTO_RETURN_SCOPE");
  if(result.status==="CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO"){verified++;continue;}
  if(result.status==="CONDITIONAL_POST_PUBLICATION_CENSORED_NO_ELIGIBLE_GROUP"){unavailable++;continue;}
  hold("CONDITIONAL_AUTO_UNKNOWN_RESULT_NO_REPLAY");
 }
 return {status:"BOUNDED_CONDITIONAL_POST_PUBLICATION_TICK_NO_GO",attempted,unavailable,verified,providerCalls:0,paidReservations:0,phase6PaidGo:false};
}
export async function runP6NativePostProducer(env,{emitDiagnostic=()=>{}}={}){
 let stage="ADMISSION",c,automatic;
 try{c=admitP6NativePostProducer(env);automatic=admitP6ConditionalPostAutoPublication(env,{allowUnavailable:true});}
 catch(e){emitDiagnostic(postDiagnostic(stage,e));throw e;}
 const reader=new pg.Client({connectionString:env.P6_PRIVATE_READER_DATABASE_URL,connectionTimeoutMillis:8000,query_timeout:25000}),
  publisher=new pg.Client({connectionString:env.P6_PRIVATE_PUBLISHER_DATABASE_URL,connectionTimeoutMillis:8000,query_timeout:35000}),
  raw=new pg.Pool({connectionString:env.V39_P5_SOURCE_DATABASE_URL,max:1,connectionTimeoutMillis:8000,query_timeout:20000});
 let conditionalResources;
 try{
  stage="READER_CONNECT";
  await reader.connect();await reader.query("SET ROLE phase6_private_frozen_reader_v39");
  stage="CLOCK_AND_DAY_SELECTION";
  const clock=await readP6T24RoutingClock(reader,c.trust);
  const planningDays=selectP6ProspectivePostPublicationDays(c.calendar,clock,verifyP6NativePostDelegation(c.trust,c.authority),automatic);
  const days=planningDays.selectedDayIndices,dayDiagnostic={elapsedProspectivePublicationDayIndices:planningDays.elapsedProspectivePublicationDayIndices,
   historicalCustodyNotProved:true,parentOutcomeTailUnchanged:true,
   conditionalAutoPublicationStatus:automatic?"ADMITTED":env.P6_CONDITIONAL_POST_AUTO_PUBLICATION_APPROVED==="1"?"OPTIONAL_COMMISSIONING_UNAVAILABLE":"DISABLED"};
  if(!days.length)return {status:"NO_CURRENT_POST_OUTCOME_DAYS",...dayDiagnostic,providerCalls:0,phase6PaidGo:false};
  const sourcePool=makeP5Stage28DedicatedRolePool(raw,{group:"source",reviewedDedicatedLogin:"phase5_p5_source_login_20261108",
   forbiddenApplicationLogin:"phase5_runtime_application_login"});
  stage="SOURCE_HINT_SCAN";
  const scan=await scanP6CurrentPostWindowHints({readerClient:reader,sourcePool,trust:c.trust,authority:c.authority,runDayIndices:days,clock});
  // Counts distinguish no native evidence from a conditional-only
   // population or a disabled nonpaid conditional producer. Never report
   // a metadata hint as authorization or a scientifically valid label.
   const planning={nativeQueryHintCount:scan.nativeQueryHintCount,conditionalUnindexedQueryHintCount:scan.conditionalUnindexedQueryHintCount,
    conditionalNonpaidPublicationAdmitted:automatic,conditionalAutomaticPaidDispatchAuthorized:false,...dayDiagnostic};
   if(!scan.privateWindows.length&&(!automatic||!scan.privateConditionalHints.length))return {status:"NO_PROSPECTIVE_NATIVE_POST_WINDOW",...planning,missingDays:scan.missingDays,missingDayIndices:scan.missingDayIndices,
   late:scan.late,notYet:scan.notYet,alreadyIndexedHints:scan.already,crossUtc:scan.crossUtc,sourceLifetimeInsufficient:scan.sourceLifetimeInsufficient,signedDayLifetimeInsufficient:scan.signedDayLifetimeInsufficient,
   conditionalT6QueryHintCount:scan.conditionalT6QueryHintCount,conditionalT6SnapshotHintCount:scan.conditionalT6SnapshotHintCount,
   conditionalHintsNotAutomaticAdmission:true,providerCalls:0,phase6PaidGo:false};
  stage="PUBLISHER_CONNECT";
  await publisher.connect();await publisher.query("SET ROLE phase6_private_frozen_publisher_v39");
  stage="PUBLICATION";
  const started=performance.now();
  let conditional;
  if(automatic&&scan.privateConditionalHints.length){
   // Reuse the existing commissioned conditional reader, actual signed
   // publisher and standalone review selector. No additional scheduler,
   // writer role, provider secret, paid child or manual query selector.
   const local={...env};for(const k of ["P6_PRIVATE_PUBLISHER_DATABASE_URL","P6_PRIVATE_POST_REVIEWER_KEY_BASE64","P6_PRIVATE_DAY_REVIEWER_KEY_BASE64"])delete local[k];
   const [{openP6ConditionalPostReadResources},{publishP6OneConditionalPost,P6ConditionalPostPlanningUnavailable},{readStandaloneReview}]=await Promise.all([
    import("../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39.ts"),
    import("../server/lib/disruption/phase6ConditionalPostSignedPublication_v39.ts"),
    import("./v39_phase6_conditional_post_producer_v39.ts")]);
   conditionalResources=openP6ConditionalPostReadResources(local);
   const plan=chooseP6ConditionalPostPlanningHints(scan.privateConditionalHints,conditionalResources.compiled.policy,scan.privateObservedDbClockUtc);
   conditional=await executeP6ConditionalPostProducerTick(plan,h=>publishP6OneConditionalPost({
    resources:conditionalResources,readerClient:reader,publisherClient:publisher,trust:c.trust,authority:c.authority,
    runDayIndex:h.runDayIndex,sourceQuerySha256:h.queryDigestSha256,githubRunId:env.GITHUB_RUN_ID,automaticPlanning:true,
    readStandaloneReview:ids=>readStandaloneReview(local,reader,h.runDayIndex,ids)}),e=>e instanceof P6ConditionalPostPlanningUnavailable);
  }
  const result=await executeP6PostProducerTick(scan,h=>runP6NativePostPublication({readerClient:reader,publisherClient:publisher,sourcePool,
   trust:c.trust,authority:c.authority,t24Trust:c.t24Trust,selector:h,githubRunId:env.GITHUB_RUN_ID}),()=>performance.now(),Math.max(0,240000-(performance.now()-started)));
  return conditional?{...result,...planning,conditionalPublication:conditional}:{...result,...planning};
 }catch(e){emitDiagnostic(postDiagnostic(stage,e));throw e;}
 finally{await Promise.allSettled([raw.end(),reader.end(),publisher.end(),...(conditionalResources?[conditionalResources.close()]:[])]);}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{console.log(JSON.stringify(await runP6NativePostProducer(process.env,{emitDiagnostic:x=>console.error(JSON.stringify(x))})));}
 catch(e){const m=String(e?.message??"");console.error(/^HOLD_P6_NATIVE_POST_[A-Z0-9_]+$/.test(m)?m:"HOLD_P6_NATIVE_POST_PRODUCER_REDACTED_NO_BLIND_REPLAY");process.exitCode=2;}
}
