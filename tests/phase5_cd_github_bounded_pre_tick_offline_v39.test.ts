import {createHash} from "node:crypto";
import {describe,it,expect,vi} from "vitest";
import * as stage14 from "../server/lib/disruption/phase5V0079SingleBoundFlightPreWriter_v39";
import {classifyP6CurrentPreTaskFailure,canContinueIndependentLaterPreLanes} from "../server/lib/disruption/phase6CurrentPreFailureDiagnostic_v39.mjs";
import {
 verifyP5CdFrozenRoster,bindP5CdTaskToFrozenPermit,
 runP5CdGithubPreTick,resolveP5CdPhase7Pre,type P5CdFrozenRoster
} from "../server/lib/disruption/phase5CdGithubBoundedPreTick_v39";
import type {P5CdClaimedTask} from
 "../server/lib/disruption/phase5CdDurableQueueClient_v39";
import {requireP5CdGithubPreRelease}
 from "../server/lib/disruption/phase5CdGithubPreReleaseGate_v39";

const sha=(x:string)=>x.repeat(64);
const code="a".repeat(40);
const native="2035-11-25T12:00:00.000Z";
const cutoff="2035-11-25T06:00:00.000Z";
const qid="c23e4567-e89b-42d3-a456-426614174013";
const file="data-collection/phase5/frozen/ci_v39_cd_existing_t6_packet.json";
const rights=sha("d"),manifest=sha("a");
function gate(){
 return{
  schema:"v39.phase5.cd-gh-pre-explicit-release.v1" as const,
  releaseMode:"PHASE5_CANARY" as const,
  approvedCodeSha:code,rosterSha256:"",
  rightsSha256:rights,manifestSha256:manifest,
  stop:false as const,providerCalls:0 as const,
  scientificFreezeEstablishedByThisFunction:false as const
 };
}
function fixture(){
 const permit={
  expectedRestrictedPreWriterRole:"phase5_fids_pre_writer_prod_20261107",
  manifestSha256:manifest,expectedReviewedSourceRightsSha256:rights,
  externalNativeTPhysicalLegAndSourceUseReviewed:true,
  expectedSourceResponseSha256:sha("c"),
  reviewedFrameSha256:sha("e"),
  queryDigestSha256:sha("2"),
  expectedReviewedReleaseSha256:sha("3"),
  expectedProviderContractSha256:sha("4"),
  expectedEarlyDrawSha256:sha("5"),
  reviewedConfigSha256:sha("6"),
  independentlyReviewedOperatingLegEvidenceSha256:sha("7"),
  independentlyReviewedNativeTEvidenceSha256:sha("8"),
  independentlyReviewedRunAndRetentionEvidenceSha256:sha("9"),
  frozenBuilderSha256:sha("c"),
  builderFrozenAtUtc:"2035-11-25T05:00:00.000Z",
  selectedTConfig:{
   milestone:"departure.scheduledTime.utc",
   version:"ci-native-t",
   artifactHash:sha("f"),verifiedProviderNativeSchedule:true,
   semanticsEvidenceSha256:sha("8")
  },
  expectedGithubSourceRunId:"42363348888",
  runDayIndex:1,slot:"HUB",airportIcao:"WSSS",
  maxPopulationStalenessSeconds:3600,
  reviewedT24WitnessReceipt:{schema:"ci-prior-independent-witness"} ,
  flightInstanceId:"leg:ci:cd:t6:001",horizon:"T-6h",
  selectedTNativeUtc:native,expectedSourcePopulationQueryId:qid
 };
 const packetBytes=Buffer.from(JSON.stringify({
  schema:"v39.phase5.github-witnessed-later-pre-reviewed.v1",
  reviewedCodeSha:code,
  independentLaterHorizonAndT24ReviewAttested:true,
  prePermit:permit
 }));
 const packetSha256=createHash("sha256").update(packetBytes).digest("hex");
 const roster:P5CdFrozenRoster={
  schema:"v39.phase5.cd-existing-signed-pre-packet-roster.v1",
  reviewedCodeSha:code,manifestSha256:manifest,rightsSha256:rights,
  entries:[{filePath:file,packetSha256}]
 };
 const rosterBytes=Buffer.from(JSON.stringify(roster));
 const release={...gate(),rosterSha256:createHash("sha256")
  .update(rosterBytes).digest("hex")};
 const packetSet=verifyP5CdFrozenRoster(rosterBytes,roster,
  [{filePath:file,packetSha256,bytes:packetBytes}],release);
 const task:P5CdClaimedTask={
  taskId:"12",manifestSha256:manifest,
  flightInstanceId:permit.flightInstanceId,
  horizon:"T-6h",selectedNativeTUtc:native,
  predictionCutoffUtc:cutoff,packetSha256,
  sourcePopulationQueryId:qid,
  sourceResponseSha256:sha("c"),
  reviewedSourceRightsSha256:rights,
  sourceExpiresAtUtc:"2035-11-26T00:00:00.000Z",
  state:"CLAIMED",leaseOwner:"ci-gh-worker-12",
  leaseGeneration:"1",leaseUntilUtc:"2035-11-25T05:59:00.000Z"
 };
 return {roster,rosterBytes,release,packetSha256,packetBytes,
  packetSet,task,permit};
}
function env():NodeJS.ProcessEnv{
 return{
  GITHUB_ACTIONS:"true",GITHUB_REPOSITORY:"HKcode22/ReplitTranvr",
  GITHUB_REF:"refs/heads/main",GITHUB_EVENT_NAME:"workflow_dispatch",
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
  P5_CD_GH_PRE_ROSTER_SHA256:sha("e"),
  V39_P5_MANIFEST_SHA256:manifest,V39_P5_RIGHTS_SHA256:rights,
  P5_V39_PRE_DATABASE_URL:
   "postgresql://phase5_p30_pre_login_20261107:mock@remote.example.com/neondb?sslmode=verify-full"
 };
}
describe("Phase5 GH bounded tick with existing signed PRE packets",()=>{
 it("F026: fixed task failure categories never expose exception text or imply replay",()=>{
  const marker="synthetic-private-identity-and-connection-string";
  const error=Object.assign(new Error(marker),{code:"55P03"});
  expect(classifyP6CurrentPreTaskFailure("STAGE14",error)).toBe("STAGE14:DB_LOCK_UNAVAILABLE");
  expect(classifyP6CurrentPreTaskFailure("STAGE14",new Error("REFUSED_P5_STAGE14_PRE_PRE_COMMIT_MARGIN_NOT_PROTECTED"))).toBe("STAGE14:COMMIT_MARGIN_EXHAUSTED");
  expect(classifyP6CurrentPreTaskFailure("STAGE14",Object.assign(new Error(marker),{code:"P5_STAGE14_PRECOMMIT_40001_ABORT_CONFIRMED"}))).toBe("STAGE14:PRECOMMIT_SERIALIZATION_ABORT_REPORTED");
  expect(classifyP6CurrentPreTaskFailure("QUEUE_ACK",error)).toBe("QUEUE_ACK:DB_LOCK_UNAVAILABLE");
  expect(classifyP6CurrentPreTaskFailure("QUEUE_ACK",Error("REFUSED_P5_CD_GH_TICK_POSTCOMMIT_QUEUE_ACK_UNCERTAIN"))).toBe("QUEUE_ACK:NOT_ACKNOWLEDGED");
  expect(classifyP6CurrentPreTaskFailure("STAGE14",Error("REFUSED_P5_STAGE14_PRE_V0088_REAL_QUEUE_SAME_TX_PROOF_NOT_VERIFIED"))).toBe("STAGE14:LEASE_SOURCE_OR_CUTOFF_FENCE");
  expect(classifyP6CurrentPreTaskFailure("SUPPLEMENTAL_FEATURE_ADMISSION",Error("REFUSED_P5_CD_GH_TICK_SUPPLEMENTAL_FEATURES_NOT_APPROVED_BEFORE_QUEUE_WRITE_START"))).toBe("SUPPLEMENTAL_FEATURE_ADMISSION:REVIEWED_FEATURE_RELEASE_NOT_ENABLED");
  expect(classifyP6CurrentPreTaskFailure(marker,new Error(marker))).toBe("UNKNOWN_TASK_STAGE:UNCLASSIFIED_REDACTED");
  expect(classifyP6CurrentPreTaskFailure("STAGE14",new Error("REFUSED_P5_STAGE14_PRE_PRE_COMMIT_MARGIN_NOT_PROTECTED:"+marker))).toBe("STAGE14:UNCLASSIFIED_REDACTED");
 });
 it("W065: distinguish uncertain commit from acknowledged commit with unverified readback, without authorizing replay",()=>{
  const hold="REFUSED_P5_STAGE14_PRE_POST_COMMIT_PROOF_MISSING_OR_AMBIGUOUS_QUARANTINE_NO_RETRY";
  for(const category of ["COMMIT_ACK_UNCERTAIN","SNAPSHOT_READBACK_UNVERIFIED","PACKET_B_READBACK_UNVERIFIED","RESULT_FINALIZATION_UNVERIFIED"]){
   const code="P5_STAGE14_"+category;
   expect(classifyP6CurrentPreTaskFailure("STAGE14",Object.assign(new Error(hold),{code}))).toBe("STAGE14:"+category);
   expect(classifyP6CurrentPreTaskFailure("STAGE14",Object.assign(new Error("synthetic-private-text"),{code}))).toBe("STAGE14:UNCLASSIFIED_REDACTED");
   expect(classifyP6CurrentPreTaskFailure("QUEUE_ACK",Object.assign(new Error(hold),{code}))).toBe("QUEUE_ACK:UNCLASSIFIED_REDACTED");
   expect(classifyP6CurrentPreTaskFailure("STAGE14_PERMIT_PREFLIGHT",Object.assign(new Error(hold),{code}))).toBe("STAGE14_PERMIT_PREFLIGHT:POST_COMMIT_PROOF_UNRESOLVED");
  }
  expect(classifyP6CurrentPreTaskFailure("STAGE14",new Error(hold))).toBe("STAGE14:POST_COMMIT_PROOF_UNRESOLVED");
  expect(classifyP6CurrentPreTaskFailure("STAGE14",Object.assign(new Error(hold),{code:"synthetic-private-code"}))).toBe("STAGE14:POST_COMMIT_PROOF_UNRESOLVED");
 });
 it("F026: only confirmed local Stage14 rollback can leave independent rosters running",()=>{
  const fail={taskId:"1",result:"WRITE_STARTED_UNKNOWN_NO_AUTORETRY",failureCategory:"STAGE14:PRECOMMIT_SERIALIZATION_ABORT_REPORTED",confirmedStage14SerializationAbort:true};
  const ok={taskId:"2",result:"VERIFIED_ON_TIME"};
  const report={schema:"v39.phase5.cd-gh-bounded-pre-tick.v1",status:"HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY",claimed:2,verified:1,results:[fail,ok],reaped:[],providerCalls:0,paidProviderCalls:0,tasksEnqueued:0,independentScientificFreezeGranted:false,phase6PaidGoGrantedByTick:false};
  expect(canContinueIndependentLaterPreLanes(report)).toBe(true);
  const lock={taskId:"1",result:"WRITE_STARTED_UNKNOWN_NO_AUTORETRY",failureCategory:"STAGE14:IDENTITY_LOCK_ABORT_REPORTED",confirmedStage14IdentityLockAbort:true};
  expect(canContinueIndependentLaterPreLanes({...report,results:[lock,ok]})).toBe(true);
  for(const row of [{...lock,confirmedStage14IdentityLockAbort:undefined},{...lock,failureCategory:"STAGE14:DB_LOCK_UNAVAILABLE"},
   {...lock,confirmedStage14SerializationAbort:true},{...lock,failureCategory:"QUEUE_ACK:DB_LOCK_UNAVAILABLE"}])
   expect(canContinueIndependentLaterPreLanes({...report,results:[row,ok]})).toBe(false);
  expect(canContinueIndependentLaterPreLanes({...report,results:[{...fail,failureCategory:"STAGE14:COMMIT_SERIALIZATION_ABORT_REPORTED"},ok]})).toBe(true);
  for(const changed of [
   {...report,results:[{...fail,confirmedStage14SerializationAbort:undefined},ok]},
   {...report,results:[{...fail,failureCategory:"STAGE14:DB_LOCK_UNAVAILABLE"},ok]},
   ...["COMMIT_ACK_UNCERTAIN","SNAPSHOT_READBACK_UNVERIFIED","PACKET_B_READBACK_UNVERIFIED","RESULT_FINALIZATION_UNVERIFIED"].map(c=>({...report,results:[{...fail,failureCategory:"STAGE14:"+c},ok]})),
   {...report,results:[{...fail,failureCategory:"QUEUE_ACK:NOT_ACKNOWLEDGED"},ok]},
   {...report,results:[fail,{...ok,taskId:"1"}]},
   {...report,results:[fail,{...ok,result:"REJECTED_UNSIGNED_TASK_NO_WRITE"}]},
   {...report,verified:0},{...report,reaped:[{taskId:"3",state:"QUARANTINED"}]},
   {...report,providerCalls:1},{...report,claimed:3},{...report,results:[]}
  ])expect(canContinueIndependentLaterPreLanes(changed)).toBe(false);
 });
 it("pins exact existing T6 packet bytes and all immutable queue source identifiers",()=>{
  const f=fixture();
  expect(f.packetSet.size).toBe(1);
  expect(bindP5CdTaskToFrozenPermit(f.task,f.packetSet).flightInstanceId)
   .toBe("leg:ci:cd:t6:001");
  expect(f.release.rosterSha256).toMatch(/^[0-9a-f]{64}$/);
 });
 it("refuses replaced packet bytes, substituted roster, altered rights and native T",()=>{
  const f=fixture();
  expect(()=>verifyP5CdFrozenRoster(f.rosterBytes,f.roster,
   [{filePath:file,packetSha256:f.packetSha256,
    bytes:Buffer.concat([f.packetBytes,Buffer.from("altered")])}],
   f.release)).toThrow("FROZEN_PACKET_BYTES_OR_FILE_NOT_MATCHED");
  expect(()=>verifyP5CdFrozenRoster(f.rosterBytes,f.roster,
   [{filePath:file,packetSha256:f.packetSha256,bytes:f.packetBytes}],
   {...f.release,rosterSha256:sha("f")}
  )).toThrow("FROZEN_ROSTER_NOT_INDEPENDENTLY_PINNED");
  expect(()=>bindP5CdTaskToFrozenPermit({
   ...f.task,reviewedSourceRightsSha256:sha("f")
  },f.packetSet)).toThrow("QUEUE_TASK_AND_FROZEN_PERMIT_IDENTITY_MISMATCH");
  expect(()=>bindP5CdTaskToFrozenPermit({
   ...f.task,selectedNativeTUtc:"2035-11-25T12:15:00.000Z"
  },f.packetSet)).toThrow("QUEUE_TASK_AND_FROZEN_PERMIT_IDENTITY_MISMATCH");
 });
 it("rejects a forged packet that lacks native-T/source reviewer attestation",()=>{
  const f=fixture();
  const bytes=Buffer.from(JSON.stringify({
   schema:"v39.phase5.github-witnessed-later-pre-reviewed.v1",
   reviewedCodeSha:code,
   independentLaterHorizonAndT24ReviewAttested:false,
   prePermit:f.permit
  }));
  const hash=createHash("sha256").update(bytes).digest("hex");
  const roster={...f.roster,entries:[{filePath:file,packetSha256:hash}]};
  const b=Buffer.from(JSON.stringify(roster));
  expect(()=>verifyP5CdFrozenRoster(
   b,roster,[{filePath:file,packetSha256:hash,bytes}],
   {...f.release,rosterSha256:createHash("sha256").update(b).digest("hex")}
  )).toThrow("FROZEN_PERMIT_SOURCE_RIGHTS_OR_NATIVE_T_UNREVIEWED");
 });
 it("Phase6 requires an exact independent per-packet preservation resolver before any queue SQL",async()=>{
  const f=fixture(),live={...env(),P5_CD_GH_PRE_MODE:"PHASE6_APPROVED",P5_CD_GH_PHASE5_CANARY_APPROVED:"",V39_PHASE5_FREEZE_SIGNED:"1",V39_PHASE6_PROCESS_ARMED:"1"};
  let touched=0;
  const deps={db:{query:async()=>{touched++;return{rows:[]}}},pool:{connect:async()=>{throw Error("MUST_NOT_CONNECT")}} as any,packets:f.packetSet};
  await expect(runP5CdGithubPreTick(live,deps,{owner:"ci-gh-worker-12"})).rejects.toThrow("PHASE6_P7_PRESERVATION_RESOLVER_REQUIRED");
  await expect(runP5CdGithubPreTick(live,{...deps,phase7PreResolver:async()=>({packetSha256:sha("f"),integration:null as any})},{owner:"ci-gh-worker-12"})).rejects.toThrow("P7_PRESERVATION_PROOF_WRONG_EXACT_PACKET");
  await expect(resolveP5CdPhase7Pre(live,requireP5CdGithubPreRelease(live),[...f.packetSet.values()][0],async p=>({packetSha256:p.packetSha256,integration:null as any}))).rejects.toThrow("P7_PROTECTED_POLICY_OR_DISTINCT_READER_MISSING");
  expect(touched).toBe(0);
 });
 it("STOP rejects before ANY DB claim or recovery",async()=>{
  let count=0;const fake={query:async()=>{count++;return{rows:[]}}};
  await expect(runP5CdGithubPreTick({...env(),P5_CD_GH_PRE_STOP:"1"},{
    db:fake,pool:{connect:async()=>{throw Error("not called")}} as any,
    packets:fixture().packetSet
   },{owner:"ci-gh-worker-12"})).rejects.toThrow(
    "REFUSED_P5_CD_GITHUB_PRE_");
  expect(count).toBe(0);
 });
 it("unlisted claimed task never starts PRE, never calls writer or ACK",async()=>{
  const f=fixture(),unknown={...f.task,packetSha256:sha("f")};
  const seen:string[]=[];
  const db={query:async(sql:string)=>{
   seen.push(sql);
   if(sql.includes("phase5_cd_reap_once_v39"))return{rows:[]};
   if(sql.includes("phase5_cd_claim_signed_roster_v39")){
    return{rows:[{
     task_id:unknown.taskId,manifest_sha256:unknown.manifestSha256,
     flight_instance_id:unknown.flightInstanceId,
     horizon:unknown.horizon,
     selected_native_t_utc:new Date(unknown.selectedNativeTUtc),
     prediction_cutoff_utc:new Date(unknown.predictionCutoffUtc),
     packet_sha256:unknown.packetSha256,
     source_population_query_id:unknown.sourcePopulationQueryId,
     source_response_sha256:unknown.sourceResponseSha256,
     reviewed_source_rights_sha256:unknown.reviewedSourceRightsSha256,
     source_expires_at_utc:new Date(unknown.sourceExpiresAtUtc),
     state:"CLAIMED",lease_owner:unknown.leaseOwner,
     lease_generation:"1",
     lease_until_utc:new Date(unknown.leaseUntilUtc)
    }]};
   }
   throw Error("UNEXPECTED_SQL");
  }};
  // V0092 refuses forged/unlisted database claim results AT THE ADAPTER
  // before any writer or irreversible queue start can be reached.
  await expect(runP5CdGithubPreTick(env(),{
   db,pool:{connect:async()=>{throw Error("MUST_NOT_CONNECT")}} as any,
   packets:f.packetSet
  },{owner:"ci-gh-worker-12",limit:1})).rejects.toThrow(
    "SIGNED_DB_CLAIM_CONTAINS_UNREVIEWED_FLIGHT_OR_HORIZON");
  expect(seen).toHaveLength(2);
 });
 it("false mark-write-started cannot fall through to Stage14",async()=>{
  const f=fixture();
  const seen:string[]=[];
  const db={query:async(sql:string)=>{
   seen.push(sql);
   if(sql.includes("phase5_cd_reap_once_v39"))return{rows:[]};
   if(sql.includes("phase5_cd_claim_signed_roster_v39"))return{rows:[{
     task_id:f.task.taskId,manifest_sha256:f.task.manifestSha256,
     flight_instance_id:f.task.flightInstanceId,
     horizon:f.task.horizon,
     selected_native_t_utc:new Date(f.task.selectedNativeTUtc),
     prediction_cutoff_utc:new Date(f.task.predictionCutoffUtc),
     packet_sha256:f.task.packetSha256,
     source_population_query_id:f.task.sourcePopulationQueryId,
     source_response_sha256:f.task.sourceResponseSha256,
     reviewed_source_rights_sha256:f.task.reviewedSourceRightsSha256,
     source_expires_at_utc:new Date(f.task.sourceExpiresAtUtc),
     state:"CLAIMED",lease_owner:f.task.leaseOwner,
     lease_generation:f.task.leaseGeneration,
     lease_until_utc:new Date(f.task.leaseUntilUtc)
    }]};
   if(sql.includes("phase5_cd_mark_write_started_v39"))
    return{rows:[{ok:false}]};
   throw Error("UNEXPECTED_SQL");
  }};
  const got=await runP5CdGithubPreTick(env(),{
   db,pool:{connect:async()=>{throw Error("MUST_NOT_CONNECT")}} as any,
   packets:f.packetSet
  },{owner:"ci-gh-worker-12",limit:1});
  expect(got.results[0]).toMatchObject({result:"CLAIMED_NOT_STARTED",failureCategory:"QUEUE_MARK:NOT_ACKNOWLEDGED"});
  expect(got.verified).toBe(0);
  expect(seen).toHaveLength(3);
 });
 it.each(["before","after","confirmed-abort","code-only","identity-lock","identity-code-only","COMMIT_ACK_UNCERTAIN","SNAPSHOT_READBACK_UNVERIFIED","PACKET_B_READBACK_UNVERIFIED","RESULT_FINALIZATION_UNVERIFIED"] as const)("F026: %s Stage14 failure is categorized and never acknowledges or replays",async(boundary)=>{
  const f=fixture();
  const seen:string[]=[];
  const db={query:async(sql:string)=>{
   seen.push(sql);
   if(sql.includes("phase5_cd_reap_once_v39"))return{rows:[]};
   if(sql.includes("phase5_cd_claim_signed_roster_v39"))return{rows:[{
     task_id:f.task.taskId,manifest_sha256:f.task.manifestSha256,
     flight_instance_id:f.task.flightInstanceId,
     horizon:f.task.horizon,
     selected_native_t_utc:new Date(f.task.selectedNativeTUtc),
     prediction_cutoff_utc:new Date(f.task.predictionCutoffUtc),
     packet_sha256:f.task.packetSha256,
     source_population_query_id:f.task.sourcePopulationQueryId,
     source_response_sha256:f.task.sourceResponseSha256,
     reviewed_source_rights_sha256:f.task.reviewedSourceRightsSha256,
     source_expires_at_utc:new Date(f.task.sourceExpiresAtUtc),
     state:"CLAIMED",lease_owner:f.task.leaseOwner,
     lease_generation:f.task.leaseGeneration,
     lease_until_utc:new Date(f.task.leaseUntilUtc)
    }]};
   if(sql.includes("phase5_cd_mark_write_started_v39"))
    return{rows:[{ok:true}]};
   throw Error("UNEXPECTED_SQL");
  }};
  // Inject the failure at the existing writer boundary; do not change
  // global protected process flags to manufacture a production admission.
  const postCommit=["COMMIT_ACK_UNCERTAIN","SNAPSHOT_READBACK_UNVERIFIED","PACKET_B_READBACK_UNVERIFIED","RESULT_FINALIZATION_UNVERIFIED"].includes(boundary);
  const error=postCommit?Object.assign(new Error("REFUSED_P5_STAGE14_PRE_POST_COMMIT_PROOF_MISSING_OR_AMBIGUOUS_QUARANTINE_NO_RETRY"),{code:"P5_STAGE14_"+boundary}):
   boundary==="confirmed-abort"?new stage14.P5Stage14ConfirmedPrecommitSerializationAbort():
   boundary==="identity-lock"?new stage14.P5Stage14ConfirmedIdentityLockAbort():
   Object.assign(new Error("synthetic-private-identity"),{code:boundary==="code-only"?"P5_STAGE14_PRECOMMIT_40001_ABORT_CONFIRMED":
    boundary==="identity-code-only"?"P5_STAGE14_IDENTITY_LOCK_55P03_ABORT_CONFIRMED":"55P03"});
  const failed=boundary==="before"?vi.spyOn(stage14,"preflightP5Stage14ReviewedPermitV39").mockImplementationOnce(()=>{throw error;}):
   vi.spyOn(stage14,"persistP5V0079SingleBoundFlightPre").mockRejectedValueOnce(error);
  try{
   const got=await runP5CdGithubPreTick(env(),{
    db,pool:{connect:async()=>{throw Error("MUST_NOT_CONNECT")}} as any,
    packets:f.packetSet
   },{owner:"ci-gh-worker-12",limit:1});
   expect(got.results[0]).toMatchObject(boundary==="before"?
    {result:"REJECTED_UNSIGNED_TASK_NO_WRITE",failureCategory:"STAGE14_PERMIT_PREFLIGHT:DB_LOCK_UNAVAILABLE"}:
    {result:"WRITE_STARTED_UNKNOWN_NO_AUTORETRY",failureCategory:postCommit?"STAGE14:"+boundary:boundary==="after"?"STAGE14:DB_LOCK_UNAVAILABLE":
     boundary==="identity-lock"||boundary==="identity-code-only"?"STAGE14:IDENTITY_LOCK_ABORT_REPORTED":"STAGE14:PRECOMMIT_SERIALIZATION_ABORT_REPORTED"});
   expect(got.results[0].confirmedStage14SerializationAbort).toBe(boundary==="confirmed-abort"?true:undefined);
   expect(got.results[0].confirmedStage14IdentityLockAbort).toBe(boundary==="identity-lock"?true:undefined);
   expect(canContinueIndependentLaterPreLanes(got)).toBe(boundary==="confirmed-abort"||boundary==="identity-lock");
   expect(got.status).toBe("HOLD_UNSIGNED_OR_UNCERTAIN_SNAPSHOT_NO_REPLAY");
   expect(failed).toHaveBeenCalledTimes(1);
   expect(JSON.stringify(got)).not.toContain("synthetic-private-identity");
   expect(got.verified).toBe(0);
   expect(seen).toHaveLength(boundary==="before"?2:3);
  }finally{failed.mockRestore();}
 });
});

describe("explicit missing-T24 later queue policy",()=>{
 function standalone(){
  const f=fixture(),protocol=sha("b");
  const permit={...f.permit,reviewedT24WitnessReceipt:undefined,
   reviewedStandaloneLaterNoT24:{
    schema:"v39.phase5.standalone-later-asof-no-t24.v1",
    reviewedProtocolSha256:protocol,
    reviewedOriginalResponseSha256:f.permit.expectedSourceResponseSha256,
    reviewedNativeTSemanticsSha256:f.permit.independentlyReviewedNativeTEvidenceSha256,
    missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED",
    independentLaterAsOfAndMissingnessReviewAttested:true
   }};
  const packetBytes=Buffer.from(JSON.stringify({
   schema:"v39.phase5.github-standalone-later-pre-asof-reviewed.v2",reviewedCodeSha:code,
   independentlyReviewedLaterWithoutT24AsOfAttested:true,prePermit:permit}));
  const packetSha256=createHash("sha256").update(packetBytes).digest("hex");
  const entries=[{filePath:file,packetSha256,bytes:packetBytes}];
  const roster={...f.roster,entries:[{filePath:file,packetSha256}]};
  const bytes=Buffer.from(JSON.stringify(roster));
  const release={...f.release,rosterSha256:createHash("sha256").update(bytes).digest("hex")};
  return {permit,protocol,entries,roster,bytes,release};
 }
 it("defaults to witnessed only; separately pinned protocol admits exact standalone packet",()=>{
  const f=standalone();
  expect(()=>verifyP5CdFrozenRoster(f.bytes,f.roster,f.entries,f.release)).toThrow("T24_WITNESS_OR_STANDALONE");
  expect(()=>verifyP5CdFrozenRoster(f.bytes,f.roster,f.entries,{...f.release,independentlyApprovedStandaloneProtocolSha256:sha("f")})).toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  const packets=verifyP5CdFrozenRoster(f.bytes,f.roster,f.entries,{...f.release,independentlyApprovedStandaloneProtocolSha256:f.protocol});
  expect(packets.size).toBe(1);
 });
 it("worker must refuse an already assembled standalone map before any SQL unless separate approval exists",async()=>{
  const f=standalone(),packets=verifyP5CdFrozenRoster(f.bytes,f.roster,f.entries,{...f.release,independentlyApprovedStandaloneProtocolSha256:f.protocol});
  let count=0;
  const deps={db:{query:async()=>{count++;return{rows:[]}}},pool:{connect:async()=>{throw Error("MUST_NOT_CONNECT")}} as any,packets};
  await expect(runP5CdGithubPreTick(env(),deps,{owner:"ci-gh-worker-12"})).rejects.toThrow("MISSING_SIGNED_INDEPENDENT_STANDALONE_REVIEW");
  expect(count).toBe(0);
  expect(()=>requireP5CdGithubPreRelease({...env(),P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:f.protocol})).toThrow("STANDALONE_PROTOCOL_PRESENT_WITHOUT_APPROVAL");
  const report=await runP5CdGithubPreTick({...env(),P5_CD_GH_STANDALONE_LATER_APPROVED:"1",P5_CD_GH_STANDALONE_LATER_PROTOCOL_SHA256:f.protocol},deps,{owner:"ci-gh-worker-12"});
  expect(report.claimed).toBe(0);
  expect(report.paidProviderCalls).toBe(0);
  expect(count).toBe(2);
 });
});


it("F026/F027/F048/F033 W064/W065 H064/H065: exact PRE stage fault matrix, never a replay grant",()=>{
 const scenarios=[
 [
  "PACKET_BINDING",
  "CLAIMED_TASK_MISSING_IN_SIGNED_ROSTER",
  "CLAIMED_TASK_NOT_IN_SIGNED_ROSTER"
 ],
 [
  "PACKET_BINDING",
  "QUEUE_TASK_AND_FROZEN_PERMIT_IDENTITY_MISMATCH",
  "QUEUE_PERMIT_IDENTITY_MISMATCH"
 ],
 [
  "PACKET_BINDING",
  "QUEUE_CUTOFF_OR_NATIVE_T_CHANGED",
  "QUEUE_CUTOFF_OR_NATIVE_T_DRIFT"
 ],
 [
  "P7_POLICY",
  "PHASE5_CANARY_CANNOT_USE_PHASE6_PRESERVATION_RESOLVER",
  "PRESERVATION_RESOLVER_WRONG_MODE"
 ],
 [
  "P7_POLICY",
  "PHASE6_P7_PRESERVATION_RESOLVER_REQUIRED_BEFORE_QUEUE",
  "PRESERVATION_RESOLVER_MISSING"
 ],
 [
  "P7_POLICY",
  "P7_PRESERVATION_PROOF_WRONG_EXACT_PACKET",
  "PRESERVATION_PROOF_PACKET_MISMATCH"
 ],
 [
  "STAGE14_PERMIT_PREFLIGHT",
  "ORIGINAL_STAGE14_REVIEWED_NATIVE_T_CHANGED",
  "REVIEWED_NATIVE_T_DRIFT"
 ],
 [
  "INDEPENDENT_SNAPSHOT_READBACK",
  "ORIGINAL_STAGE14_DURABLE_PRE_RESULT_NOT_ACCEPTED",
  "STAGE14_RESULT_NOT_ACCEPTED"
 ],
 [
  "INDEPENDENT_SNAPSHOT_READBACK",
  "INDEPENDENT_SNAPSHOT_READBACK_NOT_UNIQUE",
  "SNAPSHOT_READBACK_NOT_UNIQUE"
 ],
 [
  "INDEPENDENT_SNAPSHOT_READBACK",
  "INDEPENDENT_SNAPSHOT_IDENTITY_SOURCE_OR_CUTOFF_DRIFT",
  "SNAPSHOT_IDENTITY_SOURCE_OR_CUTOFF_DRIFT"
 ],
 [
  "INDEPENDENT_SNAPSHOT_READBACK",
  "POSTCOMMIT_DB_TIMESTAMP_MISSING",
  "POSTCOMMIT_DB_TIMESTAMP_MISSING"
 ]
];
 for(const [stage,reason,category] of scenarios){
  const exact="REFUSED_P5_CD_GH_TICK_"+reason;
  expect(classifyP6CurrentPreTaskFailure(stage,new Error(exact))).toBe(stage+":"+category);
  expect(classifyP6CurrentPreTaskFailure(stage,new Error(exact+":synthetic-private"))).toBe(stage+":UNCLASSIFIED_REDACTED");
  expect(classifyP6CurrentPreTaskFailure("QUEUE_ACK",new Error(exact))).toBe("QUEUE_ACK:UNCLASSIFIED_REDACTED");
 }
 for(const [code,category] of [["57014","DB_QUERY_CANCELLED_OR_TIMEOUT"],["55P03","DB_LOCK_UNAVAILABLE"],["40001","DB_SERIALIZATION_CONFLICT"],["40P01","DB_DEADLOCK"],["42501","DB_PERMISSION_DENIED"],["08006","DB_CONNECTION_FAILURE"]])
  for(const stage of ["PACKET_BINDING","CONDITIONAL_SCOPE","STAGE14","P7_READBACK","INDEPENDENT_SNAPSHOT_READBACK","QUEUE_ACK"])
   expect(classifyP6CurrentPreTaskFailure(stage,Object.assign(new Error("private"),{code}))).toBe(stage+":"+category);
});
