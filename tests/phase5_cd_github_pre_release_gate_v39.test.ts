import {describe,it,expect,vi} from "vitest";
import {createHash,generateKeyPairSync,sign} from "node:crypto";
import {p5CdPreRoutingWindowMs,p5CdProspectivePreTimingReviewPreimageV1,P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA,P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE,type P5CdProspectivePreTimingReviewV1} from "../server/lib/disruption/phase5CdDurableQueueClient_v39";
import {
 requireP5CdGithubPreRelease,requireP5CdGithubEFeatures,readP5CdConditionalPreScope
} from "../server/lib/disruption/phase5CdGithubPreReleaseGate_v39";
import {chooseP6BoundedNativePreSelectors} from "../server/lib/disruption/phase6PrivateLaterQueueRosterReadOnce_v39.mjs";
import {chooseP6T24QueueRegistries} from "../server/lib/disruption/phase6PrivateT24QueueRouting_v39.mjs";
import {persistP5V0079SingleBoundFlightPre,
 type P5Stage14SingleFlightPrePermit}
 from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";

const sha="a".repeat(40);
const hash="b".repeat(64);
function approved():NodeJS.ProcessEnv{
 return{
  GITHUB_ACTIONS:"true",
  GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",
  GITHUB_EVENT_NAME:"schedule",
  GITHUB_RUN_ATTEMPT:"1",
  GITHUB_SHA:sha,
  P5_CD_GH_PRE_APPROVED_CODE_SHA:sha,
  P5_CD_GH_CODE_LINEAGE_VERIFIED:sha+":"+sha,
  P5_CD_GH_PRE_CONFIRM:"ONE_SIGNED_SOURCE_BOUND_CD_PRE_NO_PROVIDER",
  P5_CD_GH_PRE_ARMED:"1",
  P5_CD_GH_PRE_STOP:"0",
  P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",
  P5_CD_GH_PHASE5_CANARY_APPROVED:"",
  V39_PHASE5_FREEZE_SIGNED:"1",
  V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
  V39_PHASE6_PROCESS_ARMED:"1",
  ADB_AUTO_COLLECT:"0",
  AERODATABOX_API_KEY:"",
  AERODATABOX_WEBHOOK_SECRET:"",
  DATABASE_URL:"",
  V39_DATABASE_RUNTIME_URL:"",
  V39_P5_SOURCE_DATABASE_URL:"",
  P5_CD_GH_PRE_ROSTER_SHA256:hash,
  V39_P5_RIGHTS_SHA256:hash,
  V39_P5_MANIFEST_SHA256:hash,
  P5_V39_PRE_DATABASE_URL:
   "postgresql://phase5_p30_pre_login_20261107:ci-placeholder@reviewed.example.com/neondb?sslmode=verify-full"
 };
}
describe("Phase5 C+D real GH Stage14 and STOP/release admission",()=>{
 it("permits only separately signed non-provider Phase5 canary before Phase6 GO",()=>{
  const e={
   ...approved(),P5_CD_GH_PRE_MODE:"PHASE5_CANARY",
   P5_CD_GH_PHASE5_CANARY_APPROVED:"1",
   V39_PHASE5_FREEZE_SIGNED:"0",V39_PHASE6_PROCESS_ARMED:"0"
  };
  const out=requireP5CdGithubPreRelease(e);
  expect(out.releaseMode).toBe("PHASE5_CANARY");
  expect(out.providerCalls).toBe(0);
  expect(out.scientificFreezeEstablishedByThisFunction).toBe(false);
  expect(()=>requireP5CdGithubPreRelease({
   ...e,P5_CD_GH_PHASE5_CANARY_APPROVED:""
  })).toThrow("NO_REVIEWED_MAIN_SOURCE_RIGHTS_FROZEN_GO_OR_STOP_ACTIVE");
  expect(()=>requireP5CdGithubPreRelease({
   ...e,V39_PHASE6_PROCESS_ARMED:"1"
  })).toThrow("NO_REVIEWED_MAIN_SOURCE_RIGHTS_FROZEN_GO_OR_STOP_ACTIVE");
 });
 it("requires specific main SHA and existing dedicated Stage30 PRE secret",()=>{
  const g=requireP5CdGithubPreRelease(approved());
  expect(g.schema).toBe("v39.phase5.cd-gh-pre-explicit-release.v1");
  expect(g.stop).toBe(false);
  expect(g.scientificFreezeEstablishedByThisFunction).toBe(false);
 });
 it.each([
  ["stopped",{P5_CD_GH_PRE_STOP:"1"}],
  ["no arm",{P5_CD_GH_PRE_ARMED:""}],
  ["no scientific freeze",{V39_PHASE5_FREEZE_SIGNED:""}],
  ["no source rights",{V39_PHASE5_SOURCE_RIGHTS_APPROVED:""}],
  ["no Phase6 approved arm",{V39_PHASE6_PROCESS_ARMED:"0"}],
  ["different code",{P5_CD_GH_PRE_APPROVED_CODE_SHA:"c".repeat(40)}],
  ["PR run",{GITHUB_REF:"refs/pull/100/merge"}],
  ["PR event",{GITHUB_EVENT_NAME:"pull_request"}],
  ["retry",{GITHUB_RUN_ATTEMPT:"2"}],
  ["wrong repository",{GITHUB_REPOSITORY:"example/other"}],
  ["provider credential",{AERODATABOX_API_KEY:"present"}],
  ["ordinary runtime DB",{DATABASE_URL:"a-database"}],
  ["source credential",{V39_P5_SOURCE_DATABASE_URL:"source"}],
  ["wrong PRE user",{P5_V39_PRE_DATABASE_URL:
   "postgresql://travnr_runtime:secret@reviewed.example.com/neondb"}],
  ["local DB",{P5_V39_PRE_DATABASE_URL:
   "postgresql://phase5_p30_pre_login_20261107:secret@localhost:5432/neondb"}],
  ["roster SHA invalid",{P5_CD_GH_PRE_ROSTER_SHA256:"bad"}],
  ["missing manifest",{V39_P5_MANIFEST_SHA256:""}]
 ])("refuses %s before any database or provider call",(_name,delta)=>{
  expect(()=>requireP5CdGithubPreRelease({...approved(),...delta}))
   .toThrow("REFUSED_P5_CD_GITHUB_PRE_");
 });
 it("allows first Amendment E route fields only after separate E release",()=>{
  const e=approved();
  expect(()=>requireP5CdGithubEFeatures(e))
   .toThrow("AMENDMENT_E_SOURCE_FEATURE_RELEASE_NOT_APPROVED");
  expect(requireP5CdGithubEFeatures({
   ...e,P5_CD_GH_E_ROUTE_FEATURES_APPROVED:"1"
  }).providerCalls).toBe(0);
 });
 it("original Stage14 refuses GH queue fence when STOP/unreleased before any SQL",async()=>{
  let connected=0;
  const fake={connect:async()=>{connected++;throw Error("MUST_NOT_CONNECT");}};
  const task={taskId:"1",owner:"cd-github-worker01",
   generation:"1",packetSha256:hash};
  await expect(persistP5V0079SingleBoundFlightPre(
   fake as any,{} as P5Stage14SingleFlightPrePermit,{
    realV0088QueueFenceGh:task
   })).rejects.toThrow("REFUSED_P5_CD_GITHUB_PRE_");
  expect(connected).toBe(0);
 });
 it("S024/F033: actual Stage14 later writer uses installed authenticated prospective timing, never a legacy fallback",async()=>{
  const keys=generateKeyPairSync("ed25519"),digest=(v:Buffer)=>createHash("sha256").update(v).digest("hex");
  const protocol="d".repeat(64),windows={"T-24h":900,"T-6h":900,"T-90m":300};
  const profile=Buffer.from(JSON.stringify({schema:"v39.phase5.cd-prospective-pre-timing-policy.v1",manifestSha256:hash,protocolSha256:protocol,earlyWindowSecondsByHorizon:windows,commitMarginMs:2000}));
  const reviewer=digest(keys.publicKey.export({type:"spki",format:"der"}));
  const review:P5CdProspectivePreTimingReviewV1={schema:P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA,audience:P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE,approved:true,profileSha256:digest(profile),manifestSha256:hash,protocolSha256:protocol,earlyWindowSecondsByHorizon:windows,commitMarginMs:2000,reviewerFingerprintSha256:reviewer};
  const signed={review,signatureBase64:sign(null,p5CdProspectivePreTimingReviewPreimageV1(review),keys.privateKey).toString("base64")};
  const e={...approved(),P5_CD_GH_PRE_MODE:"PHASE5_CANARY",P5_CD_GH_PHASE5_CANARY_APPROVED:"1",V39_PHASE5_FREEZE_SIGNED:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_P5_CD_V0088_STAGE14_CI:"",V39_P5_CD_STAGE14_FENCE_DISPOSABLE:"",V39_P5_CD_STAGE14_RECEIPT_DISPOSABLE:""};
  const timing={P5_CD_GH_PROSPECTIVE_PRE_TIMING_ENABLED:"1",P5_CD_GH_PROSPECTIVE_PRE_TIMING_POLICY_BASE64:profile.toString("base64"),P5_CD_GH_PROSPECTIVE_PRE_TIMING_POLICY_SHA256:digest(profile),P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEW_BASE64:Buffer.from(JSON.stringify(signed)).toString("base64"),P5_CD_GH_PROSPECTIVE_PRE_TIMING_PROTOCOL_SHA256:protocol,P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(keys.publicKey.export({type:"spki",format:"pem"})).toString("base64"),P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEWER_FINGERPRINT_SHA256:reviewer};
  const verifiedPolicy=requireP5CdGithubPreRelease({...e,...timing}).prospectiveTimingPolicy!;
  expect(p5CdPreRoutingWindowMs("T-6h",hash)).toBe(660000);
  expect(p5CdPreRoutingWindowMs("T-24h",hash,verifiedPolicy)).toBe(1380000);
  expect(p5CdPreRoutingWindowMs("T-6h",hash,verifiedPolicy)).toBe(1380000);
  expect(p5CdPreRoutingWindowMs("T-90m",hash,verifiedPolicy)).toBe(780000);
  expect(()=>p5CdPreRoutingWindowMs("T-6h",protocol,verifiedPolicy)).toThrow("INVALID_PROSPECTIVE_TIMING_BINDING");
  expect(()=>p5CdPreRoutingWindowMs("T-6h",hash,{...verifiedPolicy})).toThrow("INVALID_PROSPECTIVE_TIMING_BINDING");
  const now="2035-11-25T05:00:00.000Z",ms=Date.parse(now);
  const item=(shardIndex:number,horizon:string,lead:number)=>({selector:{runDayIndex:1,shardIndex,hardLatestUtc:new Date(ms+1800000).toISOString()},cutoffs:[ms+lead],horizons:[horizon]});
  const candidates=[item(1,"T-6h",1380000),item(2,"T-6h",1380001),item(3,"T-90m",780000),item(4,"T-90m",780001),item(5,"T-6h",2000)];
  expect(chooseP6BoundedNativePreSelectors(candidates,now)).toEqual([]);
  expect(chooseP6BoundedNativePreSelectors(candidates,now,verifiedPolicy,hash).map(x=>x.shardIndex)).toEqual([3,1]);
  expect(()=>chooseP6BoundedNativePreSelectors([item(1,"wrong",900000)],now,verifiedPolicy,hash)).toThrow("PROSPECTIVE_NATIVE_PRE_HORIZON_DRIFT");
  const trust={manifestSha256:hash,policyValidFromUtc:"2035-11-24T00:00:00.000Z",policyValidUntilUtc:"2035-11-26T00:00:00.000Z"};
  const set=Object.defineProperty({status:"CURRENT_PRIVATE_T24_REGISTRY_SET_NO_GO",providerCalls:0,databaseWrites:0,phase6PaidGo:false,runDayIndex:1,observedDbClockUtc:now,registryCount:1},"privateRegistries",{value:[{reg:{runDayIndex:1,shardIndex:1,entries:[{flightInstanceId:"ci",cutoffUtc:new Date(ms+1380000).toISOString()}]},review:{runDayIndex:1,shardIndex:1,registrySha256:hash}}],enumerable:false,writable:false});
  expect(chooseP6T24QueueRegistries([set],trust,"PRE_EXECUTION").selectors).toEqual([]);
  expect(chooseP6T24QueueRegistries([set],trust,"PRE_EXECUTION",verifiedPolicy).selectors).toHaveLength(1);
  expect(()=>chooseP6T24QueueRegistries([set],{...trust,manifestSha256:protocol},"PRE_EXECUTION",verifiedPolicy)).toThrow("INVALID_PROSPECTIVE_TIMING_BINDING");
  const native="2035-11-25T12:00:00.000Z",role="phase5_fids_pre_writer_prod_20261107";
  const p={manifestSha256:hash,queryDigestSha256:hash,expectedSourceResponseSha256:hash,expectedReviewedReleaseSha256:hash,expectedReviewedSourceRightsSha256:hash,expectedProviderContractSha256:hash,expectedEarlyDrawSha256:hash,reviewedFrameSha256:hash,reviewedConfigSha256:hash,independentlyReviewedOperatingLegEvidenceSha256:hash,independentlyReviewedNativeTEvidenceSha256:hash,independentlyReviewedRunAndRetentionEvidenceSha256:hash,frozenBuilderSha256:hash,builderFrozenAtUtc:"2035-11-24T00:00:00.000Z",expectedSourcePopulationQueryId:"c23e4567-e89b-42d3-a456-426614174013",expectedGithubSourceRunId:"42363348888",expectedRestrictedPreWriterRole:role,flightInstanceId:"leg:ci:prospective:later",slot:"HUB",horizon:"T-6h",airportIcao:"WSSS",runDayIndex:1,maxPopulationStalenessSeconds:3600,externalNativeTPhysicalLegAndSourceUseReviewed:true,reviewedT24WitnessReceipt:{},selectedTNativeUtc:native,selectedTConfig:{verifiedProviderNativeSchedule:true,milestone:"departure.scheduledTime.utc",semanticsEvidenceSha256:hash,artifactHash:hash,version:"ci"}} as unknown as P5Stage14SingleFlightPrePermit;
  const task={taskId:"1",owner:"cd-github-worker01",generation:"1",packetSha256:hash};
  try{
   for(const [enabled,installed,lead,horizon,expected] of [
    [false,false,240,"T-6h","FLIGHT_PRE_NOT_YET_DUE"],
    [true,false,240,"T-6h","PROSPECTIVE_TIMING_PROFILE_NOT_INSTALLED_OR_MISMATCHED"],
    [true,true,240,"T-6h","CI_STOP_BEFORE_TASK_FENCE"],
    [true,true,901,"T-6h","FLIGHT_PRE_NOT_YET_DUE"],
    [true,true,2,"T-6h","MISSED_OWN_FLIGHT_PRE_CUTOFF_NO_BACKFILL"],
    [true,true,240,"T-90m","CI_STOP_BEFORE_TASK_FENCE"],
    [true,true,301,"T-90m","FLIGHT_PRE_NOT_YET_DUE"]
   ] as const){
    for(const [k,v] of Object.entries(e))vi.stubEnv(k,v??"");
    for(const [k,v] of Object.entries(timing))vi.stubEnv(k,enabled?v:"");
    const cutoff=Date.parse(native)-(horizon==="T-6h"?21600000:5400000),queries:string[]=[];
    const release=vi.fn();
    const pool={connect:async()=>({release,query:async(sql:string,args?:unknown[])=>{
     queries.push(sql);
     if(sql.startsWith("SELECT current_database()"))return {rows:[{db:"neondb",actor:role,ro:"off",at:new Date(cutoff-lead*1000),replica:false,can_pre:true,can_update:false,can_delete:false,can_source:false,can_t24_witness:true}]};
     if(sql.includes("phase5_cd_pre_timing_profile_matches_v39")){
      expect(args).toEqual([hash,protocol,digest(profile),requireP5CdGithubPreRelease(process.env).prospectiveTimingPolicy!.reviewSha256,reviewer]);
      return {rowCount:1,rows:[{ok:installed}]};
     }
     if(sql.startsWith("SELECT pg_advisory_xact_lock"))throw Error("CI_STOP_BEFORE_TASK_FENCE");
     if(sql.startsWith("BEGIN")||sql.startsWith("SET LOCAL")||sql==="ROLLBACK")return {rows:[]};
     throw Error("UNEXPECTED_SQL "+sql);
    }})};
    await expect(persistP5V0079SingleBoundFlightPre(pool as any,{...p,horizon},{realV0088QueueFenceGh:task})).rejects.toThrow(expected);
    expect(queries.filter(q=>q.includes("phase5_cd_pre_timing_profile_matches_v39"))).toHaveLength(enabled?1:0);
    expect(queries.filter(q=>q==="ROLLBACK")).toHaveLength(1);
    expect(release).toHaveBeenCalledTimes(1);
    expect(queries.some(q=>/^\s*INSERT\b/i.test(q))).toBe(false);
   }
  }finally{vi.unstubAllEnvs();}
 });
 it("cannot enable GH Amendment E without real queue claim",async()=>{
  let connected=0;
  const fake={connect:async()=>{connected++;throw Error("MUST_NOT_CONNECT");}};
  await expect(persistP5V0079SingleBoundFlightPre(
   fake as any,{} as P5Stage14SingleFlightPrePermit,{
    amendmentENativeRouteBoundGh:true
   })).rejects.toThrow("GH_E_ROUTE_REQUIRES_EXPLICIT_REAL_CD_LEASE");
  expect(connected).toBe(0);
 });
});

it("projects standalone approval from exact protected conditional daily bytes without a second native secret",()=>{
 const protocol="c".repeat(64),rights="b".repeat(64),content="d".repeat(64),standalone="e".repeat(64);
 const validFromUtc="2026-11-27T00:00:00.000Z",validUntilUtc="2027-01-01T00:00:00.000Z";
 const p={schema:"v39.phase6.delegated-daily-source-review-policy.v1",delegatedDailyPacketProductionApproved:true,
  approvedCodeSha:sha,manifestSha256:hash,rightsSha256:rights,releaseSha256:hash,
  conditionalPreFeatureReview:{schema:"v39.phase5.conditional-pre-feature-review-policy.v1",approved:true,rightsSha256:rights,protocolSha256:protocol,externalContentUseReviewSha256:content},
  conditionalLaterPermitReview:{schema:"v39.phase5.conditional-later-permit-review-delegation.v1",approved:true,protocolSha256:protocol,externalContentUseReviewSha256:content,validFromUtc,validUntilUtc,standaloneNoT24ProtocolSha256:standalone as string|null},
  nativeLaterReview:{nativeT24PolicyTransition:{firstConditionalRunDayIndex:5},conditionalLaterDayAppendPolicy:{conditionalLaterPreScope:{protocolSha256:protocol,externalContentUseReviewSha256:content,independentlyApprovedStandaloneProtocolSha256:standalone}}}};
 const env=(x:unknown)=>{const bytes=Buffer.from(JSON.stringify(x));return {...approved(),V39_P5_RELEASE_SHA256:hash,
  P6_CONDITIONAL_SERVICE_PROTOCOL_SHA256:protocol,P6_NONPAID_DAILY_POLICY_BASE64:bytes.toString("base64"),P6_NONPAID_DAILY_POLICY_SHA256:createHash("sha256").update(bytes).digest("hex")};};
 const gate=requireP5CdGithubPreRelease(env(p));
 expect(gate.independentlyApprovedStandaloneProtocolSha256).toBeUndefined();
 expect(gate.conditionalPreScope?.standaloneApproval).toEqual({protocolSha256:standalone,firstRunDayIndex:5,effectiveUtc:validFromUtc,validUntilUtc});
 const paired=structuredClone(p);paired.conditionalLaterPermitReview.standaloneNoT24ProtocolSha256=null;
 expect(readP5CdConditionalPreScope(env(paired))?.standaloneApproval).toBeNull();
 const drift=structuredClone(p);drift.nativeLaterReview.conditionalLaterDayAppendPolicy.conditionalLaterPreScope.independentlyApprovedStandaloneProtocolSha256="f".repeat(64);
 expect(()=>readP5CdConditionalPreScope(env(drift))).toThrow("INVALID_CONDITIONAL_STANDALONE_POLICY_PIN");
 expect(()=>readP5CdConditionalPreScope({...env(p),P6_NONPAID_DAILY_POLICY_SHA256:"0".repeat(64)})).toThrow("INVALID_CONDITIONAL_POLICY_PIN");
});
