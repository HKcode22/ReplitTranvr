import {p6ReviewedPolicyMatchesRuntime} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
/** Stored day and POST review -> original one-GET V0083 child.
 * Exact protected packet pin and existing budget/rights/GO gates remain.
 * No public checkout packet or private path in workflow inputs/logs.
 * Separate restricted reader, source, REVIEW and RESERVE roles.
 */
import {Client} from "pg";
import {sameP6NeonDatabaseEndpoint} from "../server/lib/disruption/phase6SameNeonEndpoint_v39";
import {createHash} from "node:crypto";
import {writeFileSync} from "node:fs";
import {join} from "node:path";
import {readP6StablePostTrust} from "../server/lib/disruption/phase6StoredSourceRuntimeTrust_v39.mjs";
import {readP6StoredPrivateReviewOnce} from "../server/lib/disruption/phase6StoredPrivateReviewReadOnce_v39.mjs";
import {hydrateAndInspectP6DayEpochOriginalSemanticsReadOnly} from "../server/lib/disruption/phase6DayEpochOriginalSemanticHandoff_v39.mjs";
import {readP6PrivateSourcePostOnce} from "../server/lib/disruption/phase6PrivateSourcePostReadOnce_v39.mjs";
import {admitP5SignedFuturePostGitHub,runP5SignedFuturePost,type P5SignedFuturePostPacket} from "./v39_phase5_one_signed_future_post_outcome_v0083_owner_v39";
import {requirePhase7PostConsumer,type Phase7AnyPostConsumer} from "../server/lib/disruption/phase7PostPreservationBridge_v39";
import {openPhase7ProtectedPostConsumer} from "../server/lib/disruption/phase7ProtectedPostResolver_v39";
import type {Phase7PrivateOutcomeReviewTransport} from "../server/lib/disruption/phase7SignedPostConsumer_v39";
import {openP7LocalPostTransport,openP7LocalConditionalPostTransport} from "../server/lib/disruption/phase7LocalPrivatePostHandoff_v39";
import {openP7ProtectedConditionalPostConsumer} from "../server/lib/disruption/phase6ConditionalScheduleProtectedRuntime_v39";
import {conditionalPostLogicalPath} from "../server/lib/disruption/phase6ConditionalPostSignedPublication_v39";
const SHA=/^[a-f0-9]{64}$/;
const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const hold=(s:string):never=>{throw Error("HOLD_P6_PRIVATE_POST_CHILD_"+s);};
export function admitP6PrivatePostChildTransport(env:NodeJS.ProcessEnv){
 const dynamic=env.P6_PRIVATE_POST_CHILD_MODE==="stored-current";
 if(env.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||
    env.GITHUB_REF!=="refs/heads/main"||env.GITHUB_EVENT_NAME!=="workflow_dispatch"||
    env.GITHUB_RUN_ATTEMPT!=="1"||!["stored","stored-current"].includes(env.P6_PRIVATE_POST_CHILD_MODE??"")||
    env.P6_PRIVATE_POST_CHILD_CONFIRM!==(dynamic?"ONE_CURRENT_PRIVATE_POST_ORIGINAL_V0083_MAX_TWO_UNITS":"ONE_PRIVATE_POST_ORIGINAL_V0083_MAX_TWO_UNITS")||
    env.P6_PRIVATE_POST_CHILD_APPROVED!=="1"||
    env.P6_PRIVATE_POST_LEGACY_PATH!=="PRIVATE_STORED"||
    env.P5_FUTURE_POST_CONFIRM!=="ONE_SIGNED_FUTURE_POST_V0083_MAX_2_UNITS_NO_RETRY"||
    env.V39_P5_POST_OWNER_APPROVED!=="1"||env.V39_PHASE5_FREEZE_SIGNED!=="1"||
    env.V39_PHASE6_PROCESS_ARMED!=="1"||env.V39_PHASE5_SOURCE_RIGHTS_APPROVED!=="1"||
    env.V39_P5_POST_INDEPENDENT_REST_ROLES_APPROVED!=="1"||
    env.ADB_AUTO_COLLECT!=="0"||!p6ReviewedPolicyMatchesRuntime(env,env.V39_P5_POST_APPROVED_CODE_SHA)||
    !env.AERODATABOX_API_KEY||env.DATABASE_URL||env.V39_DATABASE_RUNTIME_URL||
    env.P5_V39_PRE_DATABASE_URL||env.P5_V39_PREPARE_DATABASE_URL||
    env.P5_V39_T24_WITNESS_DATABASE_URL||env.P6_PRIVATE_PUBLISHER_DATABASE_URL)
  hold("WRONG_ORIGINAL_GO_OR_PRIVATE_TRANSPORT_SCOPE");
 const trust=readP6StablePostTrust(env);
 const number=(v:string|undefined,max:number)=>{
  if(!/^[1-9][0-9]{0,5}$/.test(v??"")||Number(v)>max)hold("BAD_EXACT_SELECTOR");
  return Number(v);
 };
 const selector={runDayIndex:number(env.P6_PRIVATE_POST_DAY,31),
  indexRevision:number(env.P6_PRIVATE_POST_REVISION,1024),
  indexSha256:env.P6_PRIVATE_POST_INDEX_SHA??"",
  shardIndex:number(env.P6_PRIVATE_POST_SHARD,100000),
  packetSha256:env.P6_PRIVATE_POST_PACKET_SHA??"",
  routingIntentSha256:env.P6_PRIVATE_POST_ROUTE_SHA??""};
 if(![selector.indexSha256,selector.packetSha256,selector.routingIntentSha256].every(x=>SHA.test(x))||
    (!dynamic&&selector.packetSha256!==env.V39_P5_POST_SIGNED_PACKET_SHA256))
  hold("PRIVATE_POST_SELECTOR_NOT_PROTECTED_PACKET_PIN");
 let reader:URL,source:URL;
 try{reader=new URL(env.P6_PRIVATE_READER_DATABASE_URL??"");source=new URL(env.V39_P5_SOURCE_DATABASE_URL??"");}
 catch{return hold("MISSING_RESTRICTED_READER_OR_SOURCE_URL");}
 if(!["postgres:","postgresql:"].includes(reader.protocol)||
    decodeURIComponent(reader.username)!==trust.expectedReaderSessionLogin||
    decodeURIComponent(source.username)!=="phase5_p5_source_login_20261108"||
    !reader.password||reader.pathname!=="/neondb"||reader.hash||!sameP6NeonDatabaseEndpoint(reader,source)||
    !reader.hostname.endsWith(".neon.tech")||(reader.port!==""&&reader.port!=="5432")||
    reader.searchParams.getAll("sslmode").length!==1||reader.searchParams.get("sslmode")!=="require"||
    [...reader.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k))||
    (reader.searchParams.has("channel_binding")&&(reader.searchParams.getAll("channel_binding").length!==1||reader.searchParams.get("channel_binding")!=="require")))
  hold("PRIVATE_READER_WRONG_TLS_OR_ROLE");
 // Dynamic mode substitutes only authenticated per-packet values. The
 // stable study/category/contract/price/frame pins stay protected.
 if(dynamic){
  if(env.P6_PRIVATE_POST_DYNAMIC_CHILD_APPROVED!=="1"||
    [env.V39_P5_POST_SIGNED_PACKET_SHA256,env.V39_P5_POST_REVIEWED_REQUEST_SHA256,
     env.V39_P5_POST_CONTEXT_SHA256].some(Boolean)||
    ![env.V39_P5_POST_CATEGORY_BUDGET_SHA256,env.V39_P5_POST_PROVIDER_CONTRACT_SHA256,
       env.V39_P5_FRAME_HASH,env.V39_P5_POST_PRICE_SHA256].every(x=>SHA.test(x??""))||
    env.NODE_TLS_REJECT_UNAUTHORIZED==="0")
   hold("DYNAMIC_POST_REQUIRES_SEPARATE_STABLE_APPROVAL_NO_LEGACY_PACKET_PINS");
  for(const [raw,login] of [[env.V39_P5_SOURCE_DATABASE_URL,"phase5_p5_source_login_20261108"],
   [env.P5_V39_OTHER_REST_REVIEW_DATABASE_URL,"phase5_p5_other_rest_review_login_20261110"],
   [env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL,"phase5_p5_other_rest_reserve_login_20261110"]] as const){
   let u:URL;try{u=new URL(raw??"");}catch{return hold("DYNAMIC_POST_RESTRICTED_DB_MISSING");}
   if(!sameP6NeonDatabaseEndpoint(reader,u)||decodeURIComponent(u.username)!==login||!u.password||
      u.searchParams.getAll("sslmode").length!==1||u.searchParams.get("sslmode")!=="require"||
      [...u.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k))||
      (u.searchParams.has("channel_binding")&&(u.searchParams.getAll("channel_binding").length!==1||u.searchParams.get("channel_binding")!=="require")))
    hold("DYNAMIC_POST_REQUIRES_DISTINCT_SAME_ENDPOINT_TLS_ROLES");
  }
 }else if(env.P6_PRIVATE_POST_DYNAMIC_CHILD_APPROVED==="1")hold("MIXED_STATIC_AND_DYNAMIC_POST_MODE");
 return {trust,selector,readerUrl:env.P6_PRIVATE_READER_DATABASE_URL!,dynamic};
}
export function bindP6PostPrivateDayRoute(handoff:any,ctx:ReturnType<typeof admitP6PrivatePostChildTransport>){
 const s=ctx.selector,z=handoff?.redactedSummary;
 if(z?.status!=="ED25519_DAY_EPOCH_ORIGINAL_SOURCE_PRE_POST_SEMANTICS_PASS_NO_GO"||
    z.runDayIndex!==s.runDayIndex||z.indexRevision!==s.indexRevision||
    z.externallySignedDayEpochIndexSha256!==s.indexSha256||
    z.reviewedEd25519SourceWasOriginalDayBytes!==true||
    z.providerCalls!==0||z.databaseWrites!==0||z.phase6PaidGo!==false||
    !Array.isArray(handoff.privateRoutingCandidates)||typeof handoff.getFrozen!=="function")
  hold("UNAUTHENTICATED_CURRENT_SIGNED_DAY");
 const routes=ctx.dynamic?handoff.privateAllDuePostRoutingCandidates:handoff.privateRoutingCandidates;
 if(!Array.isArray(routes)||routes.length>1024||
    (ctx.dynamic&&Object.getOwnPropertyDescriptor(handoff,"privateAllDuePostRoutingCandidates")?.enumerable!==false))
  hold("MISSING_PRIVATE_ALL_DUE_POST_AUDIT");
 const hits=routes.filter((r:any)=>r.lane==="POST"&&
  r.runDayIndex===s.runDayIndex&&r.shardIndex===s.shardIndex&&
  r.routingIntentSha256===s.routingIntentSha256&&r.signedFrozenSha256===s.packetSha256);
 if(hits.length!==1)hold("EXACT_DUE_POST_ROUTE_MISSING");
 const r=hits[0],post=handoff.getFrozen(r.signedFrozenPath),source=handoff.getFrozen(r.boundSourceRegistryPath);
 if(!Buffer.isBuffer(post)||hash(post)!==s.packetSha256||
    !Buffer.isBuffer(source)||hash(source)!==r.boundSourceRegistrySha256||
    !/^data-collection\/phase5\/frozen\/post_[A-Za-z0-9_-]{8,95}\.json$/.test(r.signedFrozenPath)||
    r.privateBytesOnlyFromRestrictedReader!==true||r.newPaidDispatchAuthorizedHere!==false)
  hold("PRIVATE_POST_OR_BOUND_SOURCE_BYTES_DRIFT");
 const native=JSON.parse(source.toString("utf8"));
 if(native.manifestSha256!==ctx.trust.manifestSha256||native.runDayIndex!==s.runDayIndex||
    !Array.isArray(native.entries)||native.entries.length<1||native.entries.length>96)
  hold("BAD_EXACT_BOUND_SOURCE_REGISTRY");
 const sourceDigests=native.entries.map((x:any)=>x.expectedQueryDigestSha256);
 if(sourceDigests.some((x:any)=>typeof x!=="string"||!SHA.test(x))||
    new Set(sourceDigests).size!==sourceDigests.length)
  hold("BAD_SOURCE_QUERY_DIGEST_SCOPE");
 // Delegated native POST retains the exact original anchor query for
 // recovery and subsequent actual PRE verification. Legacy reviewed
 // packets without this optional transport binding keep their old scope.
 const packet=JSON.parse(post.toString("utf8")),binding=packet.nativePostSourceBinding,
  witnessed=packet.conditionalPostSourceBinding,standalone=packet.standaloneT6PostSourceBinding;
 if(witnessed!==undefined&&standalone!==undefined)hold("CONDITIONAL_PACKET_TIER_COLLISION");
 if(witnessed!==undefined||standalone!==undefined){
  const b=witnessed??standalone,expectedSchema=witnessed!==undefined?"v39.phase6.conditional-post-source-binding.v1":"v39.phase6.standalone-t6-post-source-binding.v1",
   expectedNotBefore=Date.parse(b.assessmentWatermarkUtc)-900000;
  if(binding!==undefined||b.schema!==expectedSchema||b.sourceRegistryPath!==r.boundSourceRegistryPath||b.sourceRegistrySha256!==r.boundSourceRegistrySha256||
   !sourceDigests.includes(b.queryDigestSha256)||!SHA.test(b.policySha256??"")||!SHA.test(b.prePacketSha256??"")||r.signedFrozenPath!==conditionalPostLogicalPath(b.queryDigestSha256)||
   Date.parse(r.notBeforeUtc)!==expectedNotBefore||r.hardLatestUtc!==packet.reviewed?.postDispatchHardLatestUtc||
   !Number.isFinite(expectedNotBefore)||expectedNotBefore>=Date.parse(packet.reviewed?.postDispatchEarliestUtc)||
   (witnessed!==undefined&&(!Number.isFinite(Date.parse(b.anchorBoundPreRetentionNotAfterUtc))||Date.parse(b.anchorBoundPreRetentionNotAfterUtc)<=Date.parse(b.assessmentWatermarkUtc))))
   hold("CONDITIONAL_POST_SOURCE_BINDING_DRIFT");
  return {route:r,post,sourceDigests:[b.queryDigestSha256] as string[],observedDbClockUtc:z.observedRealPgClockUtc};
 }
 if(binding!==undefined){
  if(!binding||binding.schema!=="v39.phase6.native-post-source-binding.v1"||
     binding.sourceRegistryPath!==r.boundSourceRegistryPath||binding.sourceRegistrySha256!==r.boundSourceRegistrySha256||
     !sourceDigests.includes(binding.queryDigestSha256)||!SHA.test(binding.policySha256??"")||
     !SHA.test(packet.reviewed?.requestSha256??"")||
     r.signedFrozenPath!=="data-collection/phase5/frozen/post_"+packet.reviewed.requestSha256+".json"||
     typeof binding.anchorBoundPreRetentionNotAfterUtc!=="string"||
     !Number.isFinite(Date.parse(binding.anchorBoundPreRetentionNotAfterUtc))||
     Date.parse(binding.anchorBoundPreRetentionNotAfterUtc)<=Date.parse(r.hardLatestUtc))
   hold("DELEGATED_NATIVE_POST_SOURCE_BINDING_DRIFT");
  return {route:r,post,sourceDigests:[binding.queryDigestSha256] as string[],observedDbClockUtc:z.observedRealPgClockUtc};
 }
 return {route:r,post,sourceDigests:sourceDigests as string[],observedDbClockUtc:z.observedRealPgClockUtc};
}
export async function readP6ExactPrivatePostOriginal(ctx:ReturnType<typeof admitP6PrivatePostChildTransport>,requireCurrentRevisionForPlanning:boolean){
 const s=ctx.selector;
 const c=new Client({connectionString:ctx.readerUrl,connectionTimeoutMillis:8000,query_timeout:25000});
 await c.connect();
 let bound:ReturnType<typeof bindP6PostPrivateDayRoute>,packet:P5SignedFuturePostPacket,raw:Buffer;
 try{
  await c.query("SET ROLE phase6_private_frozen_reader_v39");
  const scope={privateStoredReviewReadOnlyApproved:true,existingPaidDispatchApproved:false};
  const day=await readP6StoredPrivateReviewOnce({client:c,trust:ctx.trust,scope,
   selector:{kind:"EXACT_DAY",runDayIndex:s.runDayIndex,indexRevision:s.indexRevision,indexSha256:s.indexSha256}});
  const handoff=await hydrateAndInspectP6DayEpochOriginalSemanticsReadOnly({client:c,pins:day.pins,wire:day.wire,
   publicKeyPem:day.publicKeyPem,scope:{privateDayRegistryReadOnlyApproved:true,existingPaidDispatchApproved:false,
    requireCurrentRevisionForPlanning}});
  bound=bindP6PostPrivateDayRoute(handoff,ctx);
  const review=await readP6StoredPrivateReviewOnce({client:c,trust:ctx.trust,scope,
   selector:{kind:"POST",runDayIndex:s.runDayIndex,shardIndex:s.shardIndex,logicalPath:bound.route.signedFrozenPath,contentSha256:s.packetSha256}});
  const read=await readP6PrivateSourcePostOnce(c,review.pins,review.wire,review.publicKeyPem);
  const z=read.redactedSummary,now=Date.parse(z.observedDatabaseClockUtc),prior=Date.parse(bound.observedDbClockUtc);
  if(z.kind!=="POST_PACKET"||z.contentSha256!==s.packetSha256||z.verifiedEd25519Review!==true||
     z.runDayIndex!==s.runDayIndex||z.shardIndex!==s.shardIndex||z.providerCalls!==0||
     !Buffer.isBuffer(read.privateBytes)||!read.privateBytes.equals(bound.post)||
     read.privateLogicalPath!==bound.route.signedFrozenPath||
     !Number.isFinite(now)||!Number.isFinite(prior)||now<prior||now-prior>120000||
     now>=Date.parse(bound.route.hardLatestUtc)||
     now>=Date.parse(day.wire.review.validUntilUtc)||now>=Date.parse(day.wire.review.retentionNotAfterUtc))
   hold("POST_PACKET_READ_OR_SIGNED_WINDOW_DRIFT");
  raw=read.privateBytes;packet=JSON.parse(raw.toString("utf8"));
 }finally{await c.end();}
 return {bound,packet,raw};
}
/** Called only AFTER actual restricted reader and separate Ed25519 review.
 * Local per-call pins are derived from the actual verified bytes, never
 * GitHub variables or caller-provided loose request/context fields.
 * Static study, code, category, price and original worker guards still apply.
 */
export function deriveP6PostOriginalLocalEnv(env:NodeJS.ProcessEnv,
 ctx:ReturnType<typeof admitP6PrivatePostChildTransport>,
 raw:Buffer,packet:P5SignedFuturePostPacket){
 if(!ctx.dynamic)return env;
 if(!Buffer.isBuffer(raw)||hash(raw)!==ctx.selector.packetSha256||
    JSON.stringify(JSON.parse(raw.toString("utf8")))!==JSON.stringify(packet)||
    packet?.schema!=="v39.phase5.github-future-post-reviewed-release.v1"||
    packet.approvedCodeSha!==ctx.trust.reviewedCodeSha||
    packet.independentSourceContentsUseAndRESTReleaseAttested!==true||
    !packet.reviewed||Object.hasOwn(packet.reviewed,"githubRunId")||
    !SHA.test(packet.reviewed.requestSha256??"")||!SHA.test(packet.reviewed.reviewedRequestContextSha256??"")||
    packet.reviewed.manifestSha256!==ctx.trust.manifestSha256||
    packet.reviewed.reviewedSourceRightsSha256!==ctx.trust.rightsSha256||
    packet.reviewed.reviewedCategoryBudgetSha256!==env.V39_P5_POST_CATEGORY_BUDGET_SHA256||
    packet.reviewed.reviewedProviderContractSha256!==env.V39_P5_POST_PROVIDER_CONTRACT_SHA256||
    packet.reviewed.reviewedProviderPriceSha256!==env.V39_P5_POST_PRICE_SHA256||
    packet.reviewed.reviewedFrameSha256!==env.V39_P5_FRAME_HASH||
    packet.reviewed.runDayIndex!==ctx.selector.runDayIndex)
  hold("AUTHENTICATED_DYNAMIC_POST_STUDY_OR_PACKET_DRIFT");
 return Object.freeze({...env,
  V39_P5_POST_SIGNED_PACKET_SHA256:ctx.selector.packetSha256,
  V39_P5_POST_REVIEWED_REQUEST_SHA256:packet.reviewed.requestSha256,
  V39_P5_POST_CONTEXT_SHA256:packet.reviewed.reviewedRequestContextSha256});
}
export async function runP6PrivatePostExistingV0083Child(env:NodeJS.ProcessEnv,phase7Consumer?:Phase7AnyPostConsumer){
 const stableEnv=Object.freeze({...env});
 requirePhase7PostConsumer(stableEnv,phase7Consumer);
 const ctx=admitP6PrivatePostChildTransport(stableEnv);
 // An admitted child can finish with its exact retained append-only revision
 // even if the current index gained other routes; it is not a new planner.
 const original=await readP6ExactPrivatePostOriginal(ctx,!ctx.dynamic);
 return runP6AuthenticatedOriginal(stableEnv,ctx,original,phase7Consumer);
}
/** Only the two entrypoints in this module can supply this authenticated,
 * immutable stored read. Do not expose a caller-provided readback port.
 * Every original V0083 and fresh PRE/clock/reservation check stays below. */
async function runP6AuthenticatedOriginal(env:NodeJS.ProcessEnv,ctx:ReturnType<typeof admitP6PrivatePostChildTransport>,
 {bound,packet,raw}:Awaited<ReturnType<typeof readP6ExactPrivatePostOriginal>>,phase7Consumer?:Phase7AnyPostConsumer){
 const preservation=requirePhase7PostConsumer(env,phase7Consumer),s=ctx.selector;
 const local=deriveP6PostOriginalLocalEnv(env,ctx,raw,packet);
 const p=admitP5SignedFuturePostGitHub(local,raw,packet,bound.route.signedFrozenPath);
 if(p.runDayIndex!==s.runDayIndex)hold("ORIGINAL_POST_WRONG_RUN_DAY");
 const conditionalPacket=packet.conditionalPostSourceBinding!==undefined||packet.standaloneT6PostSourceBinding!==undefined;
 if(packet.conditionalPostSourceBinding!==undefined&&packet.standaloneT6PostSourceBinding!==undefined)hold("CONDITIONAL_PACKET_TIER_COLLISION");
 if(preservation.outcomeTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"){
  if(!conditionalPacket)hold("CONDITIONAL_SIGNED_PACKET_REQUIRED");
  await preservation.waitForDispatch(p);
 }else if(conditionalPacket)hold("CONDITIONAL_CANNOT_USE_NATIVE_CONSUMER");
 // Pass the authenticated native route window into the existing original
 // worker. Its single actual PRE read occurs after consumer preflight and
 // immediately before REVIEW/RESERVE. No separate earlier connection/read.
 const nativeWindow=conditionalPacket?undefined:Object.freeze({notBeforeUtc:bound.route.notBeforeUtc,hardLatestUtc:bound.route.hardLatestUtc});
 return runP5SignedFuturePost(local,raw,packet,bound.route.signedFrozenPath,bound.sourceDigests,phase7Consumer,nativeWindow);
}
/** The exact authenticated packet chooses its preservation tier before
 * opening that tier's independent transport. A caller-supplied native
 * transport is still allowed, never a caller-created approval. */
export async function runP6PrivatePostWithIndependentTransport(env:NodeJS.ProcessEnv,transport?:Phase7PrivateOutcomeReviewTransport){
 const stableEnv=Object.freeze({...env});
 const context=admitP6PrivatePostChildTransport(stableEnv),original=await readP6ExactPrivatePostOriginal(context,!context.dynamic);
 const opened=(original.packet.conditionalPostSourceBinding||original.packet.standaloneT6PostSourceBinding)?
  openP7ProtectedConditionalPostConsumer(stableEnv,original.packet,openP7LocalConditionalPostTransport(stableEnv)):openPhase7ProtectedPostConsumer(stableEnv,transport??openP7LocalPostTransport(stableEnv));
 try{return await runP6AuthenticatedOriginal(stableEnv,context,original,opened.consumer);}
 finally{await opened.close();}
}
/** Nonraw aggregate projection of the existing SAME committed original's
 * classifier. Reported fields remain unverified physical evidence; a
 * conditional schedule target never contributes a physical label. */
export function p6ConditionalExecutionPhysicalObservability(a:any){
 if(a?.schema!=="v39.phase6.actual-post-outcome-observability.v1"||a.status!=="COMMITTED_POST_MATCHED_PRE_FIELD_OBSERVABILITY_NOT_ACTUAL_LABEL"||
  a.preScope!=="CURRENTLY_RETAINED_PRE_IN_EXACT_PHYSICAL_SERVICE_PARTITION"||a.fullStudyDenominatorCertified!==false||
  a.actualGateOutNumericCandidates!==0||a.physicalGateOutLabels!==0||a.physicalRunwayLabels!==0||a.providerCalls!==0)hold("ACTUAL_PHYSICAL_OBSERVABILITY_REQUIRED");
 const value=(x:unknown)=>{if(typeof x!=="number"||!Number.isSafeInteger(x)||x<0)return hold("PHYSICAL_OBSERVABILITY_COUNT");return x};
 const hs=["T-24h","T-6h","T-90m"].map(h=>a.byHorizon?.[h]);
 const sum=(...keys:string[])=>value(hs.reduce((total,c)=>total+keys.reduce((n,k)=>n+value(c?.[k]),0),0));
 const retainedNativePreHorizonObservations=sum("retainedCutoffSafePre"),matchedNativePostObservations=sum("matchedNativePost"),
  idlessReportedServiceObservations=sum("idlessExactReportedService","idlessDepartureQueryContextService");
 if(matchedNativePostObservations+idlessReportedServiceObservations>retainedNativePreHorizonObservations)hold("PHYSICAL_OBSERVABILITY_DENOMINATOR");
 // P6_POST_PARTITION_PRE_SQL deliberately retains native operating-leg PRE
 // only and excludes leg:g5a. Its zero matches do not measure conditional
 // PRE coverage; global original-body field counts are a separate census.
 return {schema:"v39.phase5b.same-original-physical-field-observability.v2",status:"REPORTED_FIELDS_UNVERIFIED_PHYSICAL_LABEL",
  originalPostDepartureRows:value(a.originalPostDepartureRows),postGenericScheduledRows:value(a.postGenericScheduledRows),postRevisedRows:value(a.postRevisedRows),postRunwayRows:value(a.postRunwayRows),
  matchedNativePostObservations,idlessReportedServiceObservations,
  retainedPrePostNotObserved:sum("postAbsent","idlessServiceNotObserved"),reportedGateBeforeRunwayObservations:sum("reportedGateBeforeRunway","idlessServiceReportedGateBeforeRunway"),
  reportedGateAfterRunwayObservations:sum("reportedGateAfterRunway","idlessServiceReportedGateAfterRunway"),actualGateOutNumericCandidates:0,physicalGateOutLabels:0,physicalRunwayLabels:0,
  preMatchScope:"RETAINED_NATIVE_OPERATING_LEG_PRE_ONLY_EXCLUDES_CONDITIONAL_PRE",retainedNativePreHorizonObservations,
  conditionalPreCoverageAssessed:false,fullStudyDenominatorCertified:false};
}
/** A partial receipt is not the legacy combined execution receipt. It is
 * emitted only for an independently read-back conditional target with an
 * explicit native diagnostic HOLD; no private identity or physical label.
 * The original workflow must still fail and must never be replayed. */
export function p6ConditionalPreservedPhysicalHoldReceipt(x:any,env:NodeJS.ProcessEnv){
 const proof=x?.phase7Preservation,a=x?.outcomeObservability;
 if(x?.status!=="POST_ORIGINAL_DURABLE_CONDITIONAL_PRESERVED_PHYSICAL_OBSERVABILITY_HOLD_NO_REPLAY"||
  x.providerOriginalCommitted!==true||x.reservedApiUnits!==2||x.actualPhysicalEventCertified!==false||
  proof?.independentlyReadBack!==true||proof.sourceMappingPersisted!==false||proof.providerCalls!==0||
  proof.verifiedGroupCount!==1||proof.conditionalObserved!==1||proof.physicalObserved!==0||
  typeof proof.observedAtUtc!=="string"||!Number.isFinite(Date.parse(proof.observedAtUtc))||
  new Date(proof.observedAtUtc).toISOString()!==proof.observedAtUtc||
  a?.status!=="POST_CAPTURE_COMMITTED_OUTCOME_AUDIT_HOLD_NO_REPLAY"||
  a.physicalGateOutLabels!==0||a.physicalRunwayLabels!==0||a.providerCalls!==0||
  env.GITHUB_REPOSITORY!=="HKcode22/ReplitTranvr"||env.GITHUB_REF!=="refs/heads/main"||
  env.GITHUB_EVENT_NAME!=="workflow_dispatch"||env.GITHUB_RUN_ATTEMPT!=="1"||
  !/^[a-f0-9]{40}$/.test(env.GITHUB_SHA??"")||!/^\d{5,25}$/.test(env.GITHUB_RUN_ID??"")||
  !SHA.test(env.P6_PRIVATE_POST_PACKET_SHA??""))hold("CONDITIONAL_PARTIAL_EXECUTION_READBACK");
 return {schema:"v39.phase5b.conditional-post-partial-execution-readback.v1",
  status:"CONDITIONAL_POST_DURABLE_TARGET_VERIFIED_PHYSICAL_AUDIT_HOLD_NO_REPLAY",
  repository:env.GITHUB_REPOSITORY,headSha:env.GITHUB_SHA,runId:env.GITHUB_RUN_ID,runAttempt:1,
  observedAtUtc:proof.observedAtUtc,postPacketSha256:env.P6_PRIVATE_POST_PACKET_SHA,
  providerOriginalCommitted:true,reservedApiUnits:2,independentlyReadBack:true,sourceMappingPersisted:false,
  verifiedGroupCount:1,conditionalObserved:1,physicalObserved:0,actualPhysicalEventCertified:false,
  physicalObservabilityStatus:"HOLD",combinedExecutionSuccessful:false};
}
if(process.env.P6_PRIVATE_POST_CHILD_ENTRYPOINT==="1"){
 Promise.resolve().then(()=>runP6PrivatePostWithIndependentTransport(process.env)).then(x=>{
  const proof=x.phase7Preservation;
  if(x.status==="ONE_FUTURE_POST_SOURCE_ORIGINAL_DURABLE_NOT_PHYSICAL_LABEL"&&proof&&"conditionalObserved" in proof){
   if(!process.env.RUNNER_TEMP||proof.conditionalObserved!==1||proof.physicalObserved!==0||!x.providerOriginalCommitted||x.reservedApiUnits!==2)hold("CONDITIONAL_EXECUTION_READBACK");
   const artifact={schema:"v39.phase5b.conditional-post-execution-readback.v1",status:"CONDITIONAL_POST_ACTUAL_ORIGINAL_AND_DURABLE_TARGET_VERIFIED",repository:process.env.GITHUB_REPOSITORY,
    headSha:process.env.GITHUB_SHA,runId:process.env.GITHUB_RUN_ID,runAttempt:1,observedAtUtc:proof.observedAtUtc,postPacketSha256:process.env.P6_PRIVATE_POST_PACKET_SHA,
    providerOriginalCommitted:true,reservedApiUnits:2,independentlyReadBack:true,sourceMappingPersisted:false,verifiedGroupCount:1,conditionalObserved:1,physicalObserved:0,actualPhysicalEventCertified:false,
    physicalFieldObservability:p6ConditionalExecutionPhysicalObservability(x.outcomeObservability)};
   writeFileSync(join(process.env.RUNNER_TEMP!,"conditional-post-execution.json"),JSON.stringify(artifact)+"\n",{flag:"wx",mode:0o600});
  }
  if(x.status==="POST_ORIGINAL_DURABLE_CONDITIONAL_PRESERVED_PHYSICAL_OBSERVABILITY_HOLD_NO_REPLAY"){
   if(!process.env.RUNNER_TEMP)hold("CONDITIONAL_PARTIAL_EXECUTION_RUNNER_TEMP");
   const artifact=p6ConditionalPreservedPhysicalHoldReceipt(x,process.env);
   writeFileSync(join(process.env.RUNNER_TEMP!,"conditional-post-partial-execution.json"),JSON.stringify(artifact)+"\n",{flag:"wx",mode:0o600});
  }
  console.log(JSON.stringify(x));
  if(x.status!=="ONE_FUTURE_POST_SOURCE_ORIGINAL_DURABLE_NOT_PHYSICAL_LABEL")process.exitCode=3;
 }).catch(()=>{console.error("HOLD_P6_PRIVATE_POST_CHILD_REDACTED_NO_RETRY");process.exitCode=2;});
}
