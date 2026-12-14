import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {createHash,createPublicKey,generateKeyPairSync,sign} from "node:crypto";
import {P5_CD_V0087_OFFSETS_MS,P5_CD_LEGACY_PRE_EARLY_MS,P5_CD_PRE_COMMIT_MARGIN_MS,
 P5_CD_PRE_LOOKAHEAD_MS,P5_CD_LEGACY_PRE_ROUTING_MS,classifyP5CdLegacyPreLeadMs,
 P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA,P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE,
 p5CdProspectivePreTimingReviewPreimageV1,previewP5CdProspectivePreTiming,
 readP5CdProspectivePreTimingPolicyV1,claimP5CdProspectiveSignedRosterDueTasksV39} from "../server/lib/disruption/phase5CdDurableQueueClient_v39";
import {PRE_HORIZON_OFFSET_MIN} from "../server/lib/disruption/preSnapshotBuilder_v3";
import {
 decideP5CdUpcomingDueWindow,waitP5CdGithubSignedDueWindow
} from "../server/lib/disruption/phase5CdGithubDbClockLookahead_v39";
import {requireP5CdGithubPreRelease,createP5CdGithubPreReleasePoller} from "../server/lib/disruption/phase5CdGithubPreReleaseGate_v39";
import {claimP5CdQueuedT24RosterTask} from "../server/lib/disruption/phase5CdGithubQueuedT24Witness_v39";
import {projectP5CdCurrentLaterRoutingPackets,type P5CdVerifiedTaskPacket}
 from "../server/lib/disruption/phase5CdGithubBoundedPreTick_v39";
const native="2035-11-25T12:00:00.000Z";
const hash="b".repeat(64);
const code="a".repeat(40);
const prospectiveManifestSha256="e".repeat(64);
const prospectiveProtocolSha256="d".repeat(64);
const timingReviewKeys=generateKeyPairSync("ed25519");
const timingReviewPublicKeyPem=timingReviewKeys.publicKey.export({type:"spki",format:"pem"}).toString();
const timingReviewFingerprint=createHash("sha256").update(createPublicKey(timingReviewPublicKeyPem)
 .export({format:"der",type:"spki"})).digest("hex");
function timingReviewWire(profileSha256:string,overrides:Record<string,unknown>={}){
 const review={schema:P5_CD_PROSPECTIVE_TIMING_REVIEW_SCHEMA,
  audience:P5_CD_PROSPECTIVE_TIMING_REVIEW_AUDIENCE,approved:true as const,
  profileSha256,manifestSha256:prospectiveManifestSha256,
  protocolSha256:prospectiveProtocolSha256,
  earlyWindowSecondsByHorizon:{"T-24h":900,"T-6h":900,"T-90m":300},
  commitMarginMs:2000,reviewerFingerprintSha256:timingReviewFingerprint,
  ...overrides} as Parameters<typeof p5CdProspectivePreTimingReviewPreimageV1>[0];
 return {review,signatureBase64:sign(null,
  p5CdProspectivePreTimingReviewPreimageV1(review),timingReviewKeys.privateKey).toString("base64")};
}
function prospectivePolicy(){
 const bytes=Buffer.from(JSON.stringify({schema:"v39.phase5.cd-prospective-pre-timing-policy.v1",
  manifestSha256:prospectiveManifestSha256,protocolSha256:prospectiveProtocolSha256,
  earlyWindowSecondsByHorizon:{"T-24h":900,"T-6h":900,"T-90m":300},commitMarginMs:2000}));
 const policySha256=createHash("sha256").update(bytes).digest("hex");
 return {bytes,policySha256,policy:readP5CdProspectivePreTimingPolicyV1(
  bytes,policySha256,prospectiveManifestSha256,prospectiveProtocolSha256,
  timingReviewWire(policySha256),timingReviewPublicKeyPem,timingReviewFingerprint)};
}
function prospectiveTimingEnv(){
 const {bytes,policySha256}=prospectivePolicy(),wire=timingReviewWire(policySha256);
 return {...env(),V39_P5_MANIFEST_SHA256:prospectiveManifestSha256,
  P5_CD_GH_PROSPECTIVE_PRE_TIMING_ENABLED:"1",
  P5_CD_GH_PROSPECTIVE_PRE_TIMING_POLICY_BASE64:bytes.toString("base64"),
  P5_CD_GH_PROSPECTIVE_PRE_TIMING_POLICY_SHA256:policySha256,
  P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEW_BASE64:Buffer.from(JSON.stringify(wire)).toString("base64"),
  P5_CD_GH_PROSPECTIVE_PRE_TIMING_PROTOCOL_SHA256:prospectiveProtocolSha256,
  P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEWER_PUBLIC_KEY_BASE64:Buffer.from(timingReviewPublicKeyPem).toString("base64"),
  P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEWER_FINGERPRINT_SHA256:timingReviewFingerprint};
}
function prospectivePackets(){
 return new Map<string,P5CdVerifiedTaskPacket>([[hash,{packetSha256:hash,permit:{
  manifestSha256:prospectiveManifestSha256,horizon:"T-6h",selectedTNativeUtc:native
 } as P5CdVerifiedTaskPacket["permit"]}]]);
}
function packets(){
 return new Map<string,P5CdVerifiedTaskPacket>([[
  hash,{packetSha256:hash,permit:{
    horizon:"T-6h",selectedTNativeUtc:native
  } as P5CdVerifiedTaskPacket["permit"]}
 ]]);
}
const env=():NodeJS.ProcessEnv=>({
 GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
 GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"schedule",
 GITHUB_RUN_ATTEMPT:"1",GITHUB_SHA:code,
 P5_CD_GH_PRE_APPROVED_CODE_SHA:code,
 P5_CD_GH_CODE_LINEAGE_VERIFIED:code+":"+code,
 P5_CD_GH_PRE_CONFIRM:"ONE_SIGNED_SOURCE_BOUND_CD_PRE_NO_PROVIDER",
 P5_CD_GH_PRE_ARMED:"1",P5_CD_GH_PRE_STOP:"0",
 P5_CD_GH_PRE_MODE:"PHASE5_CANARY",
 P5_CD_GH_PHASE5_CANARY_APPROVED:"1",
 V39_PHASE5_FREEZE_SIGNED:"0",
 V39_PHASE5_SOURCE_RIGHTS_APPROVED:"1",
 V39_PHASE6_PROCESS_ARMED:"0",ADB_AUTO_COLLECT:"0",
 P5_CD_GH_PRE_ROSTER_SHA256:hash,V39_P5_RIGHTS_SHA256:hash,
 V39_P5_MANIFEST_SHA256:hash,
 P5_V39_PRE_DATABASE_URL:
 "postgresql://phase5_p30_pre_login_20261107:ci-only@reviewed.example.com/neondb?sslmode=verify-full"
});
describe("Phase5 C+D GitHub early DB-clock PRE window, NO provider/queue writes",()=>{
 it("waits from a genuine frozen T6 to the existing 3-minute window, not to a shifted T",()=>{
  const p=packets();
  const before=decideP5CdUpcomingDueWindow("2035-11-25T05:56:58.000Z",p);
  expect(before).toEqual({
   status:"WAIT_FOR_SIGNED_CUTOFF",waitMs:2000,
   eligibleSignedCutoffs:1
  });
  expect(decideP5CdUpcomingDueWindow("2035-11-25T05:57:00.000Z",p).status)
   .toBe("DUE_WINDOW");
  expect(decideP5CdUpcomingDueWindow("2035-11-25T06:00:00.000Z",p).status)
   .toBe("NO_NEAR_SIGNED_CUTOFF");
 });
 it("exits early when signed cutoffs are far away, never waiting a month",()=>{
  expect(decideP5CdUpcomingDueWindow(
   "2035-11-25T05:45:00.000Z",packets()).status)
   .toBe("NO_NEAR_SIGNED_CUTOFF");
 });
 it("uses actual restricted DB time and stays read-only until returning due",async()=>{
  const sqls:string[]=[],sleeps:number[]=[];
  let n=0;
  const db={query:async(sql:string)=>{
   sqls.push(sql);
   n++;
   return{rows:[{
    now_utc:new Date(n===1?"2035-11-25T05:56:58.000Z":
                             "2035-11-25T05:57:00.000Z"),
    role:"phase5_fids_pre_writer_prod_20261107"
   }]};
  }};
  const result=await waitP5CdGithubSignedDueWindow(env(),db,packets(),
   async ms=>{sleeps.push(ms)});
  expect(result.status).toBe("DUE_WINDOW");
  expect(result.dbClockPolls).toBe(2);
  expect(result.waitedMs).toBe(2000);
  expect(result.tasksClaimedByWaiter).toBe(0);
  expect(result.paidProviderCalls).toBe(0);
  expect(sleeps).toEqual([2000]);
  expect(sqls.every(x=>x.startsWith("SELECT clock_timestamp()"))).toBe(true);
 });
 it("checks out one restricted session for all polls and releases it before returning or STOP",async()=>{
  for(const stop of [false,true]){
   const e=env();let connects=0,releases=0,polls=0;
   const db={query:async()=>{throw Error("REPEATED_POOL_CHECKOUT");},
    connect:async()=>{connects++;return {
     query:async()=>({rows:[{role:"phase5_fids_pre_writer_prod_20261107",now_utc:new Date(++polls===1?"2035-11-25T05:56:58.000Z":"2035-11-25T05:57:00.000Z") }]}),
     release:()=>{releases++;}
    };}};
   const work=waitP5CdGithubSignedDueWindow(e,db,packets(),async()=>{if(stop)e.P5_CD_GH_PRE_STOP="1";});
   if(stop)await expect(work).rejects.toThrow("REFUSED_P5_CD_GITHUB_PRE_");
   else expect((await work).status).toBe("DUE_WINDOW");
   expect(connects).toBe(1);expect(releases).toBe(1);expect(polls).toBe(stop?1:2);
  }
 });
 it("rejects STOP before SQL and wrong database role after a SELECT clock only",async()=>{
  let count=0;
  const db={query:async()=>{
   count++;return{rows:[{
    now_utc:new Date("2035-11-25T05:56:58.000Z"),
    role:"travnr_runtime"
   }]};
  }};
  await expect(waitP5CdGithubSignedDueWindow({
   ...env(),P5_CD_GH_PRE_STOP:"1"
  },db,packets(),async()=>{}))
   .rejects.toThrow("REFUSED_P5_CD_GITHUB_PRE_");
  expect(count).toBe(0);
  await expect(waitP5CdGithubSignedDueWindow(env(),db,packets(),async()=>{}))
   .rejects.toThrow("NOT_EXISTING_STAGE30_SET_ONLY_PRE_ROLE");
  expect(count).toBe(1);
 });
 it("observes revocation between clock polls, never continuing a stopped tick",async()=>{
  const e=env();let count=0;
  const db={query:async()=>{
   count++;
   return{rows:[{
    now_utc:new Date("2035-11-25T05:56:58.000Z"),
    role:"phase5_fids_pre_writer_prod_20261107"
   }]};
  }};
  await expect(waitP5CdGithubSignedDueWindow(e,db,packets(),
    async()=>{e.P5_CD_GH_PRE_STOP="1"}))
    .rejects.toThrow("REFUSED_P5_CD_GITHUB_PRE_");
  expect(count).toBe(1);
 });
 it("bounded time budget exits without inventing due or writing to queue",async()=>{
  const db={query:async()=>({rows:[{
   now_utc:new Date("2035-11-25T05:56:55.000Z"),
   role:"phase5_fids_pre_writer_prod_20261107"
  }]})};
  const result=await waitP5CdGithubSignedDueWindow(env(),db,packets(),
    async()=>{});
  expect(result.status).toBe("MAX_REVIEWED_LOOKAHEAD_EXHAUSTED");
  expect(result.dbClockPolls).toBeLessThanOrEqual(106);
  expect(result.tasksClaimedByWaiter).toBe(0);
 });
 it("T24 can only enter the unchanged cutoff when isolated witness scope is explicit",()=>{
  const t24=new Map(packets());
  t24.set(hash,{packetSha256:hash,permit:{
   horizon:"T-24h",selectedTNativeUtc:native
  } as P5CdVerifiedTaskPacket["permit"]});
  expect(()=>decideP5CdUpcomingDueWindow(
   "2035-11-24T11:57:00.000Z",t24))
   .toThrow("T24_OR_STANDALONE_WITNESS_REQUIRES_OTHER_WORKFLOW");
  expect(decideP5CdUpcomingDueWindow(
   "2035-11-24T11:56:58.000Z",t24,
   {allowReviewedT24Witness:true}).status)
    .toBe("WAIT_FOR_SIGNED_CUTOFF");
  expect(decideP5CdUpcomingDueWindow(
   "2035-11-24T11:57:00.000Z",t24,
   {allowReviewedT24Witness:true}).status).toBe("DUE_WINDOW");
 });
 it("T24 dedicated clock requires distinct witness credential before DB query",async()=>{
  const t24=new Map(packets());
  t24.set(hash,{packetSha256:hash,permit:{
   horizon:"T-24h",selectedTNativeUtc:native
  } as P5CdVerifiedTaskPacket["permit"]});
  const e={...env(),P5_CD_GH_T24_WITNESS_APPROVED:"1",
   P5_V39_T24_WITNESS_DATABASE_URL:
    "postgresql://phase5_p30_witness_login_20261107:ci-only@reviewed.example.com/neondb?sslmode=verify-full"};
  let n=0;
  const db={query:async()=>{n++;return{rows:[{
   now_utc:new Date("2035-11-24T11:57:00.000Z"),
   role:"phase5_fids_pre_writer_prod_20261107"
  }]};}};
  await expect(waitP5CdGithubSignedDueWindow(
   {...e,P5_CD_GH_T24_WITNESS_APPROVED:"0"},
   db,t24,async()=>{},{allowReviewedT24Witness:true}))
    .rejects.toThrow("SEPARATE_T24_WITNESS_RELEASE_NOT_REVIEWED");
  expect(n).toBe(0);
  const r=await waitP5CdGithubSignedDueWindow(
   e,db,t24,async()=>{},{allowReviewedT24Witness:true});
  expect(r.status).toBe("DUE_WINDOW");
  expect(r.tasksClaimedByWaiter).toBe(0);
  expect(n).toBe(1);
 });
});

// I204/T201: legacy signed timing stays unchanged until a separate
// prospective manifest-bound SQL/runtime policy is adopted.
describe("shared legacy PRE timing",()=>{
 it("matches immutable V0087/V0092 claim geometry and the snapshot builder",()=>{
  expect(P5_CD_LEGACY_PRE_EARLY_MS).toBe(180000);
  expect(P5_CD_PRE_COMMIT_MARGIN_MS).toBe(2000);
  expect(P5_CD_PRE_LOOKAHEAD_MS).toBe(480000);
  expect(P5_CD_LEGACY_PRE_ROUTING_MS).toBe(660000);
  for(const h of ["T-24h","T-6h","T-90m"] as const)
   expect(P5_CD_V0087_OFFSETS_MS[h]).toBe(PRE_HORIZON_OFFSET_MIN[h]*60000);
  for(const path of [
   "migrations/staged/V0087__phase5_cd_durable_per_flight_horizon_queue_v39.sql",
   "migrations/staged/V0092__phase5_cd_signed_roster_horizon_scoped_queue_claim_v39.sql"]){
   const sql=readFileSync(path,"utf8");
   expect(sql).toContain("prediction_cutoff_utc-INTERVAL '"+P5_CD_LEGACY_PRE_EARLY_MS/1000+" seconds'");
   expect(sql).toContain("prediction_cutoff_utc>clock_timestamp()+INTERVAL '"+P5_CD_PRE_COMMIT_MARGIN_MS/1000+" seconds'");
  }
 });
 it("counts every eligible packet independently of insertion order and never accepts post-cutoff timing",()=>{
  const cutoff=Date.parse("2035-11-25T06:00:00.000Z"),now=new Date(cutoff-120000).toISOString();
  const a=packets(),base=[...a.values()][0],extra="c".repeat(64);
  const later={...base,packetSha256:extra,permit:{...base.permit,selectedTNativeUtc:new Date(Date.parse(native)+300000).toISOString()}};
  a.set(extra,later);
  const expected={status:"DUE_WINDOW",waitMs:0,eligibleSignedCutoffs:2};
  expect(decideP5CdUpcomingDueWindow(now,a)).toEqual(expected);
  expect(decideP5CdUpcomingDueWindow(now,new Map([...a].reverse()))).toEqual(expected);
  expect(decideP5CdUpcomingDueWindow(new Date(cutoff-P5_CD_PRE_COMMIT_MARGIN_MS).toISOString(),packets()).status).toBe("NO_NEAR_SIGNED_CUTOFF");
  expect(decideP5CdUpcomingDueWindow(new Date(cutoff+1).toISOString(),packets()).status).toBe("NO_NEAR_SIGNED_CUTOFF");
  a.set(extra,{...later,permit:{...later.permit,selectedTNativeUtc:"invalid"}});
  expect(()=>decideP5CdUpcomingDueWindow(now,a)).toThrow("FROZEN_NATIVE_T_OR_DB_CLOCK_NOT_CANONICAL");
 });
});


describe("S024 I204/T201 prospective geometry preview, no admission",()=>{
 it("requires exact canonical policy bytes bound to the expected prospective manifest",()=>{
  const {bytes,policySha256,policy}=prospectivePolicy();
  expect(policy).toMatchObject({manifestSha256:prospectiveManifestSha256,policySha256,
   protocolSha256:prospectiveProtocolSha256,
   earlyWindowSecondsByHorizon:{"T-24h":900,"T-6h":900,"T-90m":300},
   reviewerFingerprintSha256:timingReviewFingerprint});
  expect(Object.isFrozen(policy)).toBe(true);
  expect(Object.isFrozen(policy.earlyWindowSecondsByHorizon)).toBe(true);
  expect(policy.reviewerFingerprintSha256).toBe(timingReviewFingerprint);
  expect(policy.reviewSha256).toMatch(/^[0-9a-f]{64}$/);
  expect(()=>readP5CdProspectivePreTimingPolicyV1(bytes,"f".repeat(64),prospectiveManifestSha256,
   prospectiveProtocolSha256,timingReviewWire(policySha256),timingReviewPublicKeyPem,timingReviewFingerprint))
   .toThrow("PROSPECTIVE_TIMING_POLICY_DIGEST");
  expect(()=>readP5CdProspectivePreTimingPolicyV1(bytes,policySha256,"a".repeat(64),prospectiveProtocolSha256,
   timingReviewWire(policySha256),timingReviewPublicKeyPem,timingReviewFingerprint))
   .toThrow("PROSPECTIVE_TIMING_POLICY_SCOPE");
  expect(()=>readP5CdProspectivePreTimingPolicyV1(bytes,policySha256,prospectiveManifestSha256,"f".repeat(64),
   timingReviewWire(policySha256),timingReviewPublicKeyPem,timingReviewFingerprint))
   .toThrow("PROSPECTIVE_TIMING_POLICY_SCOPE");
  const changed=Buffer.from(bytes.toString("utf8").replace('"T-90m":300','"T-90m":301'));
  const changedSha=createHash("sha256").update(changed).digest("hex");
  expect(()=>readP5CdProspectivePreTimingPolicyV1(changed,changedSha,prospectiveManifestSha256,
   prospectiveProtocolSha256,timingReviewWire(changedSha),timingReviewPublicKeyPem,timingReviewFingerprint))
   .toThrow("PROSPECTIVE_TIMING_POLICY_SCOPE");
 });
 it("rejects an unsigned, altered, wrong-key, or wrong-manifest timing review",()=>{
  const {bytes,policySha256}=prospectivePolicy(),wire=timingReviewWire(policySha256);
  const read=(reviewWire:typeof wire,pem=timingReviewPublicKeyPem,fp=timingReviewFingerprint)=>
   readP5CdProspectivePreTimingPolicyV1(bytes,policySha256,prospectiveManifestSha256,
    prospectiveProtocolSha256,reviewWire,pem,fp);
  const altered={...wire,review:{...wire.review,manifestSha256:"a".repeat(64)}};
  expect(()=>read({...wire,signatureBase64:Buffer.alloc(64).toString("base64")}))
   .toThrow("PROSPECTIVE_TIMING_REVIEW_SIGNATURE");
  expect(()=>read(altered)).toThrow("PROSPECTIVE_TIMING_REVIEW_SCOPE");
  const other=generateKeyPairSync("ed25519");
  const otherPem=other.publicKey.export({type:"spki",format:"pem"}).toString();
  expect(()=>read(wire,otherPem,timingReviewFingerprint)).toThrow("PROSPECTIVE_TIMING_REVIEW_KEY_PIN");
  expect(()=>read({...wire,review:{...wire.review,reviewerFingerprintSha256:"f".repeat(64)}}))
   .toThrow("PROSPECTIVE_TIMING_REVIEW_SCOPE");
 });
 it("keeps exact legacy boundaries unchanged",()=>{
  expect(classifyP5CdLegacyPreLeadMs(180001)).toBe("EARLY");
  expect(classifyP5CdLegacyPreLeadMs(180000)).toBe("DUE");
  expect(classifyP5CdLegacyPreLeadMs(2001)).toBe("DUE");
  expect(classifyP5CdLegacyPreLeadMs(2000)).toBe("MISSED");
  expect(classifyP5CdLegacyPreLeadMs(-1)).toBe("MISSED");
 });
 it.each([["T-24h",900000],["T-6h",900000],["T-90m",300000]] as const)("proposes %s timing without shifting cutoff or arming admission",(horizon,early)=>{
  const {policy}=prospectivePolicy();
  const cutoff=Date.parse(native)-P5_CD_V0087_OFFSETS_MS[horizon];
  const preview=(left:number)=>previewP5CdProspectivePreTiming(policy,prospectiveManifestSha256,
   horizon,native,new Date(cutoff-left).toISOString());
  const p=preview(early);
  expect(p).toMatchObject({nominalCutoffUtc:new Date(cutoff).toISOString(),
   windowOpenUtc:new Date(cutoff-early).toISOString(),observedLeadMs:P5_CD_V0087_OFFSETS_MS[horizon]+early,
   manifestSha256:prospectiveManifestSha256,protocolSha256:prospectiveProtocolSha256,
   policySha256:policy.policySha256,reviewSha256:policy.reviewSha256,
   reviewerFingerprintSha256:timingReviewFingerprint,
   status:"DUE",prospectiveDraftOnly:true,admissionAuthorized:false});
  expect(preview(early+1).status).toBe("EARLY");
  expect(preview(2001).status).toBe("DUE");
  for(const left of [2000,0,-1])expect(preview(left).status).toBe("MISSED");
  expect(classifyP5CdLegacyPreLeadMs(early)).toBe("EARLY");
 });
 it("rejects invalid horizon or clocks",()=>{
  const {policy}=prospectivePolicy();
  expect(()=>previewP5CdProspectivePreTiming(policy,prospectiveManifestSha256,"T-6h","invalid",native)).toThrow();
  expect(()=>previewP5CdProspectivePreTiming(policy,prospectiveManifestSha256,"T-6h",native,"2035-11-25T12:00:00Z")).toThrow();
  expect(()=>previewP5CdProspectivePreTiming(policy,prospectiveManifestSha256,"bad" as never,native,native)).toThrow();
  expect(()=>previewP5CdProspectivePreTiming({...policy},prospectiveManifestSha256,"T-6h",native,native))
   .toThrow("INVALID_PROSPECTIVE_TIMING_BINDING");
  expect(()=>previewP5CdProspectivePreTiming(policy,"a".repeat(64),"T-6h",native,native))
   .toThrow("INVALID_PROSPECTIVE_TIMING_BINDING");
 });
 it("uses the signed prospective profile only for its exact manifest and SQL profile",async()=>{
  const e=prospectiveTimingEnv(),release=requireP5CdGithubPreRelease(e),profile=release.prospectiveTimingPolicy!;
  const p=prospectivePackets();
  expect(profile.manifestSha256).toBe(prospectiveManifestSha256);
  expect(decideP5CdUpcomingDueWindow("2035-11-25T05:44:59.000Z",p,{prospectiveTimingPolicy:profile}))
   .toEqual({status:"WAIT_FOR_SIGNED_CUTOFF",waitMs:1000,eligibleSignedCutoffs:1});
  expect(decideP5CdUpcomingDueWindow("2035-11-25T05:45:00.000Z",p,{prospectiveTimingPolicy:profile}).status)
   .toBe("DUE_WINDOW");
  expect(decideP5CdUpcomingDueWindow("2035-11-25T05:45:00.000Z",p).status)
   .toBe("NO_NEAR_SIGNED_CUTOFF");
  expect(()=>decideP5CdUpcomingDueWindow("2035-11-25T05:45:00.000Z",packets(),{prospectiveTimingPolicy:profile}))
   .toThrow("PROSPECTIVE_TIMING_PACKET_MANIFEST_MISMATCH");

  const sqls:string[]=[],sleeps:number[]=[];let n=0;
  const db={query:async(sql:string,args:unknown[])=>{
   sqls.push(sql);expect(args).toEqual([profile.manifestSha256,profile.protocolSha256,
    profile.policySha256,profile.reviewSha256,profile.reviewerFingerprintSha256]);
   return{rows:[{now_utc:new Date(++n===1?"2035-11-25T05:44:59.000Z":"2035-11-25T05:45:00.000Z"),
    role:"phase5_fids_pre_writer_prod_20261107",timing_profile_matched:true}]};
  }};
  const result=await waitP5CdGithubSignedDueWindow(e,db,p,async ms=>{sleeps.push(ms)},
   {prospectiveTimingPolicy:profile});
  expect(result.status).toBe("DUE_WINDOW");expect(sleeps).toEqual([1000]);
  expect(sqls).toHaveLength(2);expect(sqls.every(x=>x.includes("phase5_cd_pre_timing_profile_matches_v39"))).toBe(true);
 });
 it("reuses one authenticated timing object only for identical inputs within one bounded release poller",()=>{
  const e=prospectiveTimingEnv(),read=createP5CdGithubPreReleasePoller(e);
  const original=read().prospectiveTimingPolicy!;
  expect(read().prospectiveTimingPolicy).toBe(original);
  expect(createP5CdGithubPreReleasePoller(e)().prospectiveTimingPolicy).not.toBe(original);
  e.P5_CD_GH_PRE_STOP="1";
  expect(read).toThrow("NO_REVIEWED_MAIN_SOURCE_RIGHTS_FROZEN_GO_OR_STOP_ACTIVE");
  e.P5_CD_GH_PRE_STOP="0";
  const saved=e.P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEW_BASE64!;
  const wire=JSON.parse(Buffer.from(saved,"base64").toString("utf8"));
  wire.signatureBase64=Buffer.alloc(64).toString("base64");
  e.P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEW_BASE64=Buffer.from(JSON.stringify(wire)).toString("base64");
  expect(read).toThrow("PROSPECTIVE_TIMING_REVIEW_SIGNATURE");
  e.P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEW_BASE64=saved;
  expect(read().prospectiveTimingPolicy).toBe(original);
  e.V39_P5_MANIFEST_SHA256="f".repeat(64);
  expect(read).toThrow("PROSPECTIVE_TIMING_POLICY_SCOPE");
 });
 it("refuses legacy fallback and a changed independently signed review for the same policy during the DB-clock wait",async()=>{
  const e=prospectiveTimingEnv(),profile=requireP5CdGithubPreRelease(e).prospectiveTimingPolicy!;
  let calls=0;
  const db={query:async()=>{calls++;return{rows:[{
   now_utc:new Date("2035-11-25T05:44:59.000Z"),role:"phase5_fids_pre_writer_prod_20261107",timing_profile_matched:true
  }]};}};
  await expect(waitP5CdGithubSignedDueWindow(e,db,prospectivePackets(),async()=>{}))
   .rejects.toThrow("PROSPECTIVE_TIMING_PROFILE_NOT_BOUND_TO_RELEASE_GATE");
  expect(calls).toBe(0);
  const other=generateKeyPairSync("ed25519"),pem=other.publicKey.export({type:"spki",format:"pem"}).toString();
  const fp=createHash("sha256").update(other.publicKey.export({type:"spki",format:"der"})).digest("hex");
  const review={...timingReviewWire(profile.policySha256).review,reviewerFingerprintSha256:fp};
  const wire={review,signatureBase64:sign(null,p5CdProspectivePreTimingReviewPreimageV1(review),other.privateKey).toString("base64")};
  await expect(waitP5CdGithubSignedDueWindow(e,db,prospectivePackets(),async()=>{
   e.P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEWER_PUBLIC_KEY_BASE64=Buffer.from(pem).toString("base64");
   e.P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEWER_FINGERPRINT_SHA256=fp;
   e.P5_CD_GH_PROSPECTIVE_PRE_TIMING_REVIEW_BASE64=Buffer.from(JSON.stringify(wire)).toString("base64");
  },{prospectiveTimingPolicy:profile})).rejects.toThrow("PROSPECTIVE_TIMING_PROFILE_CHANGED_DURING_WAIT");
  expect(calls).toBe(1);
 });
 it("claims through the prospective SQL overload only with an in-process verified policy",async()=>{
  const {policy}=prospectivePolicy();let sql="",args:unknown[]=[];
  const db={query:async(s:string,a:unknown[])=>{sql=s;args=a;return{rows:[]};}};
  expect(await claimP5CdProspectiveSignedRosterDueTasksV39(db,"cd-prospect-01",[hash],["T-6h"],policy,1,60))
   .toEqual([]);
  expect(sql).toContain("phase5_cd_claim_signed_roster_prospective_v39");
  expect(args).toEqual([[hash],["T-6h"],"cd-prospect-01",prospectiveManifestSha256,
   prospectiveProtocolSha256,policy.policySha256,policy.reviewSha256,timingReviewFingerprint,1,60]);
  await expect(claimP5CdProspectiveSignedRosterDueTasksV39(db,"cd-prospect-01",[hash],["T-6h"],{...policy},1,60))
   .rejects.toThrow("PROSPECTIVE_SIGNED_ROSTER_OR_VERIFIED_PROFILE_INVALID");
 });
 it("uses the reviewed wider T24 geometry only with installed independent witness admission",async()=>{
  const {policy}=prospectivePolicy();let sql="",args:unknown[]=[];
  const db={query:async(s:string,a:unknown[])=>{sql=s;args=a;return{rows:s.includes("to_regprocedure")?[{installed:true}]:[]};}};
  expect(await claimP5CdQueuedT24RosterTask(db,"cd-t24-gh-12345",hash,
   prospectiveManifestSha256,policy)).toEqual([]);
  expect(sql).toContain("phase5_cd_claim_signed_roster_prospective_v39");
  expect(args).toEqual([[hash],["T-24h"],"cd-t24-gh-12345",prospectiveManifestSha256,prospectiveProtocolSha256,policy.policySha256,policy.reviewSha256,timingReviewFingerprint,1,90]);
  await expect(claimP5CdQueuedT24RosterTask({query:async()=>({rows:[{installed:false}]})},"cd-t24-gh-12345",hash,prospectiveManifestSha256,policy)).rejects.toThrow("PROSPECTIVE_T24_WITNESS_TIMING_NOT_INSTALLED");
  const packets=prospectivePackets(),entry=packets.get(hash)!;
  packets.set(hash,{...entry,permit:{...entry.permit,horizon:"T-24h"}});
  const cutoff=Date.parse(native)-P5_CD_V0087_OFFSETS_MS["T-24h"],options={allowReviewedT24Witness:true as const,prospectiveTimingPolicy:policy};
  expect(decideP5CdUpcomingDueWindow(new Date(cutoff-900001).toISOString(),packets,options)).toMatchObject({status:"WAIT_FOR_SIGNED_CUTOFF",waitMs:1});
  expect(decideP5CdUpcomingDueWindow(new Date(cutoff-900000).toISOString(),packets,options).status).toBe("DUE_WINDOW");
  expect(decideP5CdUpcomingDueWindow(new Date(cutoff-900000).toISOString(),packets,{allowReviewedT24Witness:true}).status).toBe("NO_NEAR_SIGNED_CUTOFF");
  expect(decideP5CdUpcomingDueWindow(new Date(cutoff-180000).toISOString(),packets,options).status).toBe("DUE_WINDOW");
  expect(decideP5CdUpcomingDueWindow(new Date(cutoff-2000).toISOString(),packets,options).status).toBe("NO_NEAR_SIGNED_CUTOFF");
  await expect(claimP5CdQueuedT24RosterTask(db,"cd-t24-gh-12345",hash,
   "a".repeat(64),policy)).rejects.toThrow(
    "PROSPECTIVE_TIMING_PACKET_MANIFEST_MISMATCH");
 });
 it("requires all reviewed timing inputs and refuses a DB profile mismatch before waiting",async()=>{
  expect(()=>requireP5CdGithubPreRelease({...env(),P5_CD_GH_PROSPECTIVE_PRE_TIMING_ENABLED:"1"}))
   .toThrow("INCOMPLETE_PROSPECTIVE_TIMING_PROFILE");
  const e=prospectiveTimingEnv(),profile=requireP5CdGithubPreRelease(e).prospectiveTimingPolicy!;
  let calls=0;
  await expect(waitP5CdGithubSignedDueWindow(e,{query:async()=>{calls++;return{rows:[{
   now_utc:new Date("2035-11-25T05:44:59.000Z"),role:"phase5_fids_pre_writer_prod_20261107",timing_profile_matched:false
  }]};}},prospectivePackets(),async()=>{},{prospectiveTimingPolicy:profile}))
   .rejects.toThrow("PROSPECTIVE_TIMING_PROFILE_NOT_INSTALLED_OR_MISMATCHED");
  expect(calls).toBe(1);
 });
});

it("F026/F033 W064/H064 W076/H076: current PRE proof projection preserves full signed roster and exact timing",()=>{
 const m=prospectiveManifestSha256,now="2035-11-25T05:57:00.000Z",at=Date.parse(now);
 const offsets=P5_CD_V0087_OFFSETS_MS,ids=["1","2","3","4","5","6","7"].map(x=>x.repeat(64));
 const rows:[string,"T-6h"|"T-90m",number][]=[
  [ids[0],"T-6h",2000],[ids[1],"T-6h",2001],[ids[2],"T-6h",660000],
  [ids[3],"T-6h",660001],[ids[4],"T-90m",780000],
  [ids[5],"T-90m",780001],[ids[6],"T-6h",1380001]
 ];
 const roster=new Map<string,P5CdVerifiedTaskPacket>(rows.map(([key,horizon,left])=>[key,{
  packetSha256:key,permit:{manifestSha256:m,horizon,selectedTNativeUtc:new Date(at+left+offsets[horizon]).toISOString()} as P5CdVerifiedTaskPacket["permit"]
 }]));
 const legacy=projectP5CdCurrentLaterRoutingPackets(roster,now,m);
 expect([...legacy.selected.keys()]).toEqual([ids[1],ids[2]]);
 expect(legacy.summary).toEqual({rosterPackets:7,routedPackets:2,elapsedPackets:1,deferredPackets:4});
 const {policy}=prospectivePolicy();
 const wider=projectP5CdCurrentLaterRoutingPackets(roster,now,m,policy);
 expect([...wider.selected.keys()]).toEqual([ids[1],ids[2],ids[3],ids[4]]);
 expect(wider.summary).toEqual({rosterPackets:7,routedPackets:4,elapsedPackets:1,deferredPackets:2});
 expect(wider.selected.get(ids[3])).toBe(roster.get(ids[3]));
 expect(roster.size).toBe(7);
 expect(projectP5CdCurrentLaterRoutingPackets(roster,new Date(at+1380001).toISOString(),m,policy).selected.size).toBe(0);
 expect(()=>projectP5CdCurrentLaterRoutingPackets(roster,now,m,{...policy})).toThrow("INVALID_PROSPECTIVE_TIMING_BINDING");
 expect(()=>projectP5CdCurrentLaterRoutingPackets(roster,now,"f".repeat(64))).toThrow("CURRENT_ROSTER_ROUTING_SCOPE_INVALID");
 expect(()=>projectP5CdCurrentLaterRoutingPackets(roster,"2035-11-25T05:57:00Z",m)).toThrow("CURRENT_ROSTER_ROUTING_CLOCK_INVALID");
 const changed=new Map(roster);changed.set(ids[6],{...roster.get(ids[6])!,permit:{...roster.get(ids[6])!.permit,horizon:"T-24h"}});
 expect(()=>projectP5CdCurrentLaterRoutingPackets(changed,now,m,policy)).toThrow("CURRENT_ROSTER_ROUTING_SCOPE_INVALID");
});

it("S024 T253: prospective claim refuses a wrong manifest even with an exact requested packet SHA",async()=>{
 const {policy}=prospectivePolicy(),owner="cd-prospect-01";
 const row={task_id:"23",manifest_sha256:policy.manifestSha256,flight_instance_id:"leg:ci:durable:001",horizon:"T-6h",
 selected_native_t_utc:new Date(native),prediction_cutoff_utc:new Date("2035-11-25T06:00:00.000Z"),packet_sha256:hash,
 source_population_query_id:"c23e4567-e89b-42d3-a456-426614174013",source_response_sha256:"c".repeat(64),
 reviewed_source_rights_sha256:"d".repeat(64),source_expires_at_utc:new Date("2035-11-26T12:00:00.000Z"),
 state:"CLAIMED",lease_owner:owner,lease_generation:"3",lease_until_utc:new Date("2035-11-25T05:59:00.000Z")};
 expect(await claimP5CdProspectiveSignedRosterDueTasksV39({query:async()=>({rows:[row]})},owner,[hash],["T-6h"],policy,1,60)).toMatchObject([{manifestSha256:policy.manifestSha256,packetSha256:hash}]);
 await expect(claimP5CdProspectiveSignedRosterDueTasksV39({query:async()=>({rows:[{...row,manifest_sha256:"f".repeat(64)}]})},owner,[hash],["T-6h"],policy,1,60)).rejects.toThrow("PROSPECTIVE_SIGNED_CLAIM_MANIFEST_DRIFT");
});
