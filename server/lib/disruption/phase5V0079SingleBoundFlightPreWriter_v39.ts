/**
 * Phase5 Stage14: write ONE prospective source-bound flight PRE snapshot.
 *
 * STAGED / NO LIVE ENTRYPOINT / NO GITHUB OWNER / NO PROVIDER REQUESTS.
 * Unlike the historical generic materializer this REQUIRES a DB-clock
 * commit before that specific flight's cutoff (no retrospective backfill).
 *
 * A permit hash or boolean does NOT authenticate legal retention, native T,
 * a real physical operating leg or independent Phase5 scientific FREEZE.
 * The separately commissioned reviewer must verify those outside this code.
 */
import type {Pool,PoolClient} from "pg";
import {classifyP5CdLegacyPreLeadMs,previewP5CdProspectivePreTiming,type P5CdProspectivePreTimingPolicyV1,P5_CD_PRE_COMMIT_MARGIN_MS as COMMIT_MARGIN_MS} from "./phase5CdDurableQueueClient_v39";
import {
 buildPreSnapshot,persistPreSnapshot,PRE_HORIZON_OFFSET_MIN,
 type SelectedTMilestoneConfig,type PreHorizon
} from "./preSnapshotBuilder_v3";
import {verifyP5Stage24WitnessedFrozenT,
 type P5Stage24ReviewedT24Receipt} from "./phase5T24WitnessedLaterHorizonGuard_v39";
import {selectP5EStage14BoundRouteFeatures}
 from "./phase5AmendmentEStage14BoundRouteFeatures_v39";
import {requireP5CdGithubPreRelease,requireP5CdGithubEFeatures}
 from "./phase5CdGithubPreReleaseGate_v39";
import {selectP5EReviewedSupplementalFeatures,
 type P5EReviewedSupplementalBundle}
 from "./phase5AmendmentESignedSupplementalFeatures_v39";
import {decideP5LaterPreEvidencePath,selectP5StandaloneProtocolForPermit,
 type P5StandaloneLaterNoT24Review} from "./phase5StandaloneLaterPreWithoutT24Decision_v39";
import {persistPhase7BoundPreFragmentInTransaction,verifyPhase7PreFragmentReadback,checkProspectivePrePolicy,type Phase7BoundPreTransactionInput,type Phase7PreFragmentReceipt} from "./phase7PreFragmentTransaction_v39";
// Dormant until the actual reviewed caller and sealed policy are commissioned.
// Existing legacy/CI callers retain their original mode.
import {verifyPhase7SignedPreFieldProof,verifyPhase7SelectedFieldProofs,type Phase7VerifiedPreFieldProof} from "./phase7SignedPreFieldProof_v39";
export type Phase7PreIntegration=Pick<Phase7BoundPreTransactionInput,"contract"|"profile"|"dispositions"|"review"|"reviewSha256"|"separatelyVerifiedFields">&{
 reader:Pool;expectedReaderRole:string;signedSeparateFieldProof?:unknown;
};
/** Protected policy identity is checked independently of the packet builder.
 * The resolver must obtain actual per-permit separate-lane proof; this helper
 * does not derive a proof from the list of approved fields or source presence. */
export function requirePhase7GhPreIntegration(env:NodeJS.ProcessEnv,p:P5Stage14SingleFlightPrePermit,preserve:Phase7PreIntegration|undefined){
 if(!preserve||env.P5_CD_GH_E_ROUTE_FEATURES_APPROVED!=="1"||
    env.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256!==preserve.reviewSha256||
    !preserve.reader||typeof preserve.reader.connect!=="function"||
    !/^[a-z][a-z0-9_]{4,62}$/.test(preserve.expectedReaderRole??"")||
    ["postgres","neondb_owner",p.expectedRestrictedPreWriterRole].includes(preserve.expectedReaderRole))
  throw Error("REFUSED_P5_STAGE14_PRE_P7_PROTECTED_POLICY_OR_DISTINCT_READER_MISSING");
 checkProspectivePrePolicy(preserve,p.manifestSha256,p.expectedReviewedSourceRightsSha256);
 const fields=preserve.separatelyVerifiedFields;
 if(!Array.isArray(fields)||new Set(fields).size!==fields.length||
    preserve.dispositions.some(d=>d.disposition==="LONG_TERM_RIGHTS_REQUIRED")||
    fields.some(f=>!preserve.dispositions.some(d=>d.field===f&&
     ["INDEPENDENT_SOURCE_EXACT_LANE","PURPOSE_BOUND_REFERENCE_LANE"].includes(d.disposition))))
  throw Error("REFUSED_P5_STAGE14_PRE_P7_UNRESOLVED_OR_UNBOUND_FIELD_PROOF");
 const proof=verifyPhase7SignedPreFieldProof(env,p,preserve.reviewSha256,preserve.dispositions,preserve.signedSeparateFieldProof);
 if(proof.fields.length!==fields.length||proof.fields.some(f=>!fields.includes(f.field)))
  throw Error("REFUSED_P5_STAGE14_PRE_P7_FIELD_LIST_DRIFT");
 return preserve;
}
const SHA=/^[0-9a-f]{64}$/;
const ID=/^[a-zA-Z0-9_.:|-]{5,200}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ROLE=/^phase5_fids_pre_writer_[a-z0-9_]{6,40}$/;
const GITHUB=/^[0-9]{5,25}$/;
const ISO=/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const SLOTS=["HUB","MID_A","MID_B","REGIONAL"];
const HORIZONS=["T-24h","T-6h","T-90m"];
const CONDITIONAL_G5A_ID=/^leg:g5a:[a-f0-9]{64}$/;
/** Only emitted for PostgreSQL SQLSTATE 40001 BEFORE COMMIT, after an
 * ACKNOWLEDGED ROLLBACK. Never emitted for ambiguous COMMIT or readback.
 * Not permission by itself to retry without read-only identity check.
 */
export class P5Stage14ConfirmedPrecommitSerializationAbort extends Error{
 readonly code="P5_STAGE14_PRECOMMIT_40001_ABORT_CONFIRMED";
 constructor(){super("P5_STAGE14_PRECOMMIT_40001_ROLLBACK_ACKNOWLEDGED");}
}
/** PostgreSQL itself definitively returned 40001 from COMMIT (transaction
 * aborted, not a lost ACK), and a separate ROLLBACK was acknowledged.
 * Still requires read-only canonical flight reconciliation before retry.
 */
export class P5Stage14ConfirmedCommitSerializationAbort extends Error{
 readonly code="P5_STAGE14_COMMIT_40001_ABORT_CONFIRMED";
 constructor(){super("P5_STAGE14_COMMIT_40001_ROLLBACK_ACKNOWLEDGED");}
}

/** Only the exact per-flight/horizon advisory-lock statement timed out,
 * before any Stage14 write and with ROLLBACK acknowledged. Never a retry
 * authorization or proof of another writer's outcome. */
export class P5Stage14ConfirmedIdentityLockAbort extends Error{
 readonly code="P5_STAGE14_IDENTITY_LOCK_55P03_ABORT_CONFIRMED";
 constructor(){super("P5_STAGE14_IDENTITY_LOCK_ROLLBACK_ACKNOWLEDGED");}
}

export type P5Stage14IdentityTier=
 "PROVIDER_NATIVE_OPERATING_LEG"|"CONDITIONAL_QUERY_FILTERED_SERVICE";
const hold=(s:string):never=>{throw Error("REFUSED_P5_STAGE14_PRE_"+s);};
const instant=(s:unknown,label:string):Date=>{
 if(typeof s!=="string")
  throw Error("REFUSED_P5_STAGE14_PRE_"+label);
 if(!ISO.test(s)||!Number.isFinite(Date.parse(s))||
   new Date(s).toISOString()!==s)
  throw Error("REFUSED_P5_STAGE14_PRE_"+label);
 return new Date(s);
};
const dbTime=(v:unknown,label:string):Date=>{
 const d=v instanceof Date?v:typeof v==="string"?new Date(v):null;
 if(!d||!Number.isFinite(d.getTime()))
  throw Error("REFUSED_P5_STAGE14_PRE_"+label);
 return d;
};
export interface P5Stage14SingleFlightPrePermit{
 manifestSha256:string;queryDigestSha256:string;
 expectedSourcePopulationQueryId:string;
 expectedSourceResponseSha256:string;
 runDayIndex:number;slot:string;horizon:PreHorizon;airportIcao:string;
 flightInstanceId:string;expectedGithubSourceRunId:string;
 expectedReviewedReleaseSha256:string;
 expectedReviewedSourceRightsSha256:string;
 expectedProviderContractSha256:string;
 expectedEarlyDrawSha256:string;
 reviewedFrameSha256:string;reviewedConfigSha256:string;
 independentlyReviewedOperatingLegEvidenceSha256:string;
 independentlyReviewedNativeTEvidenceSha256:string;
 independentlyReviewedRunAndRetentionEvidenceSha256:string;
 frozenBuilderSha256:string;builderFrozenAtUtc:string;
 selectedTConfig:SelectedTMilestoneConfig;
 selectedTNativeUtc:string;
 maxPopulationStalenessSeconds:number;
 expectedRestrictedPreWriterRole:string;
 /** Normal T6/T90 path: real Stage17 readback and V0081 witness. */
 reviewedT24WitnessReceipt?:P5Stage24ReviewedT24Receipt;
 /** Opt-in independently reviewed later-only as-of protocol when T24 was
  * missed. Requires separate approved protocol SHA passed to the writer. */
 reviewedStandaloneLaterNoT24?:P5StandaloneLaterNoT24Review;
 /** Caller review attestations are metadata, NOT self-authenticating proof. */
 externalNativeTPhysicalLegAndSourceUseReviewed?:true;
 /** An explicitly adopted protocol may use Phase4's conditional-service tier
  * without reclassifying it as a provider-certified operating aircraft leg. */
 identityEvidenceTier?:P5Stage14IdentityTier;
 reviewedProtocolAmendmentSha256?:string;
 reviewedStableServiceKeySha256?:string;
 expectedOperatorFlightNumber?:string;
 expectedDestinationIcao?:string;
 externalConditionalScheduleSourceAndUseReviewed?:true;
 /** Required for the prospective Phase5B conditional SOURCE path. Older
  * offline G5A fixtures without this marker are not live Phase6 permits. */
 requireProspectiveConditionalSourceMarker?:true;
 /** Frozen source receipt inputs, never a second API reader. */
 reviewedSupplementalFeatureBundle?:P5EReviewedSupplementalBundle;
}
/** Experimental isolated PostgreSQL16 C+D claim evidence. NOT a production
 * queue permit. The real source-rights/role/lease security review is separate.
 */
export interface P5CdDisposableQueueFence{
 taskId:string;owner:string;generation:number|string;packetSha256:string;
}
function assertP5CdDisposableFenceArguments(f:P5CdDisposableQueueFence|undefined){
 const required=process.env.V39_P5_CD_STAGE14_FENCE_DISPOSABLE==="1";
 const receipt=process.env.V39_P5_CD_STAGE14_RECEIPT_DISPOSABLE==="1";
 if(receipt&&!required)
  hold("CD_RECEIPT_NEVER_WITHOUT_LOCAL_FENCE");
 if(!required&&f!==undefined)
  hold("CD_FENCE_NOT_AN_APPROVED_PRODUCTION_ENTRYPOINT");
 if(!required)return;
 if(process.env.GITHUB_ACTIONS!=="true"||
    process.env.ADB_AUTO_COLLECT!=="0"||
    process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
    process.env.AERODATABOX_API_KEY||
    process.env.AERODATABOX_WEBHOOK_SECRET||
    process.env.DATABASE_URL!==
      "postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable")
  hold("CD_FENCE_REQUIRES_LOCAL_CI_ONLY_NO_PAID_PROVIDER");
 if(!f||!/^[1-9][0-9]{0,17}$/.test(f.taskId??"")||
    typeof f.owner!=="string"||
    !/^[a-zA-Z0-9_.:-]{5,96}$/.test(f.owner)||
    !(typeof f.generation==="string"?
      /^[1-9][0-9]{0,18}$/.test(f.generation):
      Number.isSafeInteger(f.generation)&&f.generation>=1)||
    !SHA.test(f.packetSha256??""))
  hold("CD_FENCE_CLAIM_ARGUMENTS_MISSING_OR_UNREVIEWED");
}
async function assertP5CdSameTxGuard(
 c:PoolClient,p:P5Stage14SingleFlightPrePermit,
 f:P5CdDisposableQueueFence,cutoff:Date){
 // V0085 experimental DB trigger requires a transaction receipt. V0084
 // remains a distinct, earlier CI test with only the row-lock function.
 // These are STATIC, reviewed function names, never caller-controlled SQL.
 const receiptRequired=
  process.env.V39_P5_CD_STAGE14_RECEIPT_DISPOSABLE==="1";
 const fixedFunction=receiptRequired
  ?"p5_cd_stage14_ci.begin_admitted_write"
  :"p5_cd_stage14_ci.assert_write_fence";
 const proof=await c.query(
  "SELECT "+fixedFunction+"("+
  "$1::bigint,$2,$3,$4::timestamptz,$5::timestamptz,"+
  "$6,$7,$8::bigint) AS ok",
  [f.taskId,p.flightInstanceId,p.horizon,p.selectedTNativeUtc,
   cutoff.toISOString(),f.packetSha256,f.owner,f.generation]);
 if(proof.rowCount!==1||proof.rows[0]?.ok!==true)
  hold("CD_SAME_TRANSACTION_QUEUE_LOCK_PROOF_MISSING");
}

/** V0088: the REAL V0087 task table, DISPOSABLE PG16 integration only.
 * A separate audited owner/role release is required for actual live use.
 */
export type P5CdV0088RealQueueCiFence=P5CdDisposableQueueFence;
/** Narrow, synthetic CI-only entrypoint. No change to the real
 * Stage14 default feature array until source rights and field set are frozen.
 */
function assertP5ENativeRouteCi(flag:true|undefined){
 const enabled=process.env.V39_P5_E_NATIVE_ROUTE_STAGE14_CI==="1";
 if(flag===undefined)return;
 if(flag!==true||!enabled||process.env.GITHUB_ACTIONS!=="true"||
    process.env.DATABASE_URL!==
     "postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable"||
    process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
    process.env.ADB_AUTO_COLLECT!=="0"||
    process.env.AERODATABOX_API_KEY||
    process.env.AERODATABOX_WEBHOOK_SECRET||
    process.env.P5_V39_PRE_DATABASE_URL)
  hold("E_ROUTE_REQUIRES_EXPLICIT_LOCAL_NONPAID_SOURCE_BOUND_CI");
}
function assertP5CdV0088CiFence(f:P5CdV0088RealQueueCiFence|undefined){
 const enabled=process.env.V39_P5_CD_V0088_STAGE14_CI==="1";
 if(!enabled&&f!==undefined)
  hold("V0088_REAL_QUEUE_FENCE_NOT_APPROVED_OUTSIDE_DISPOSABLE_CI");
 if(!enabled)return;
 if(process.env.GITHUB_ACTIONS!=="true"||
   process.env.DATABASE_URL!==
    "postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable"||
   process.env.V39_PHASE6_PROCESS_ARMED!=="0"||
   process.env.ADB_AUTO_COLLECT!=="0"||
   process.env.AERODATABOX_API_KEY||
   process.env.AERODATABOX_WEBHOOK_SECRET||
   process.env.V39_P5_CD_STAGE14_FENCE_DISPOSABLE==="1"||
   process.env.P5_V39_PRE_DATABASE_URL||
   process.env.P5_V39_OTHER_REST_RESERVE_DATABASE_URL)
  hold("V0088_REAL_QUEUE_REQUIRES_NO_PROVIDER_LOCAL_CI_ONLY");
 if(!f||!/^[1-9][0-9]{0,17}$/.test(f.taskId??"")||
    typeof f.owner!=="string"||
    !/^[a-zA-Z0-9_.:-]{5,96}$/.test(f.owner)||
    !(typeof f.generation==="string"?
      /^[1-9][0-9]{0,18}$/.test(f.generation):
      Number.isSafeInteger(f.generation)&&f.generation>=1)||
    !SHA.test(f.packetSha256??""))
  hold("V0088_REAL_QUEUE_CLAIM_FIELDS_INVALID");
}
async function assertP5CdV0088RealSameTx(
 c:PoolClient,p:P5Stage14SingleFlightPrePermit,
 f:P5CdV0088RealQueueCiFence,cutoff:Date,readClockAfterFence=false){
 const admission="SELECT clean.phase5_cd_admit_stage14_pre_v39("+
  "$1::bigint,$2,$3::bigint,$4,$5,$6,$7,"+
  "$8::timestamptz,$9::timestamptz,$10,$11,$12) AS ok";
 // Materialize the existing volatile admission function before evaluating
 // the outer clock. Do not weaken the lease, cutoff or identity predicate.
 const result=await c.query(readClockAfterFence?
  "WITH checked AS MATERIALIZED ("+admission+") SELECT ok,clock_timestamp() AS at FROM checked":
  admission,
  [f.taskId,f.owner,f.generation,f.packetSha256,
   p.manifestSha256,p.flightInstanceId,p.horizon,
   p.selectedTNativeUtc,cutoff.toISOString(),
   p.expectedSourcePopulationQueryId,p.expectedSourceResponseSha256,
   p.expectedReviewedSourceRightsSha256]);
 if(result.rowCount!==1||result.rows[0]?.ok!==true)
  hold("V0088_REAL_QUEUE_SAME_TX_PROOF_NOT_VERIFIED");
 return readClockAfterFence?dbTime(result.rows[0].at,"DB_BEFORE_COMMIT"):undefined;
}

/** The ACTUAL LIVE V0087/V0088 admission. Not a new writer or queue.
 * The separate signed-main GH gate must already be met before any SQL.
 */
function validateP5CdGithubFence(
 f:P5CdV0088RealQueueCiFence|undefined,route:boolean,
 horizon:PreHorizon,authenticatedT24RosterSha256?:string
){
 if(authenticatedT24RosterSha256!==undefined&&(!f||horizon!=="T-24h"||
    !SHA.test(authenticatedT24RosterSha256)||
    (process.env.P5_CD_GH_PRE_ROSTER_SHA256&&
     process.env.P5_CD_GH_PRE_ROSTER_SHA256!==authenticatedT24RosterSha256)))
  hold("INVALID_SCOPED_T24_ROSTER_HANDOFF");
 if(f===undefined){
  if(route)hold("GH_E_ROUTE_REQUIRES_EXPLICIT_REAL_CD_LEASE");
  return;
 }
 if(process.env.V39_P5_CD_V0088_STAGE14_CI==="1"||
    process.env.V39_P5_CD_STAGE14_FENCE_DISPOSABLE==="1"||
    process.env.V39_P5_CD_STAGE14_RECEIPT_DISPOSABLE==="1")
  hold("PRODUCTION_C_D_NOT_MIXED_WITH_DISPOSABLE_CI");
 if(!/^[1-9][0-9]{0,17}$/.test(f.taskId??"")||
    typeof f.owner!=="string"||
    !/^[a-zA-Z0-9_.:-]{5,96}$/.test(f.owner)||
    !(typeof f.generation==="string"?
      /^[1-9][0-9]{0,18}$/.test(f.generation):
      Number.isSafeInteger(f.generation)&&f.generation>=1)||
    !SHA.test(f.packetSha256??""))
  hold("UNREVIEWED_GITHUB_C_D_LEASE_IDENTITY");
 const t24=horizon==="T-24h"?
  {allowReviewedT24Witness:true as const}:undefined;
 // Current T24 authenticates a singleton roster in a local copy, not
 // process.env. Reuse that exact already-verified digest; never set a
 // process-global roster or override any STOP, role, code or rights flag.
 const env=authenticatedT24RosterSha256===undefined?process.env:
  {...process.env,P5_CD_GH_PRE_ROSTER_SHA256:authenticatedT24RosterSha256};
 return route?requireP5CdGithubEFeatures(env,t24):requireP5CdGithubPreRelease(env,t24);
}

export interface P5Stage14SingleFlightPreResult{
 /** In-process handoff to Stage17 only; never serialized as public evidence. */
 readonly privateProspectiveTimingPolicy?:P5CdProspectivePreTimingPolicyV1;
 schema:"v39.phase5.stage14.single-bound-flight-pre-writer.v1";
 status:"ONE_SOURCE_BOUND_PROSPECTIVE_PRE_SAVED_NOT_SCIENTIFIC_FREEZE";
 identityEvidenceTier:P5Stage14IdentityTier;
 conditionalServiceCertifiedPhysicalLeg:false;
 runDayIndex:number;slot:string;horizon:PreHorizon;
 cutoffUtc:string;boundPopulationQueryId:string;
 /** Exact durable ID read BACK after acknowledged PG COMMIT; Stage17 must
  * use this rather than a guessed or separately copied snapshot identity. */
 committedSnapshotId:string;
 sourceOriginalCommittedBeforeFlightCutoff:true;
 flightPreCommittedBeforeOwnCutoff:true;
 postCommitDatabaseReadbackVerified:true;
 postCommitDbClockAtUtc:string;
 preSnapshotsInserted:1;providerCalls:0;alertCreates:0;
 authenticPersistedT24WitnessAnchoredForLaterHorizon:boolean;
 laterPreEvidenceTier:"NATIVE_T24"|"WITNESSED_T24_LATER"|"STANDALONE_ASOF_LATER_MISSING_T24";
 missingT24ExplicitlyRecordedWithoutBackfill:boolean;
 externalNativeTIndependentlyAuthenticatedByThisFunction:false;
 externalPhysicalOperatingLegIndependentlyAuthenticatedByThisFunction:false;
 providerRightsIndependentlyCertifiedByThisFunction:false;
 actualOnlyWheelsOffAndOutcomeCertified:false;
 phase7DerivedPreFragmentIndependentlyVerified?:true;
 phase5FreezePassed:false;phase6PaidGo:false;
}
export const P5_STAGE14_BOUND_SOURCE_SQL=[
 "SELECT q.manifest_sha256,q.run_day_index,q.slot_id,q.horizon,",
 "q.airport_icao,q.github_run_id,q.state,q.early_draw_sha256,",
 "q.reviewed_release_sha256,q.rights_review_sha256,q.provider_contract_sha256,",
 "q.service_window_start_utc,q.service_window_end_utc,",
 "a.github_run_id AS attempt_run_id,a.committed_at_utc AS reserved_at,",
 "b.population_query_id,b.response_hash AS original_response_hash,",
 "b.rights_review_sha256 AS bound_rights,b.source_expires_at_utc,",
 "b.normalized_members_count,b.bound_at_utc,",
 "r.available_at AS source_available,r.fids_retrieval_utc,",
 "r.raw_persisted_at_utc,r.response_hash AS fids_response_hash,",
 "r.source_airport_icao AS fids_airport_icao,",
 "r.raw_payload#>>'{fidsRequestContract,phase5ConditionalService,protocolSha256}' AS conditional_source_protocol_sha256,",
 "(r.raw_payload IS NOT NULL AND r.raw_expired_at_utc IS NULL)",
 " AS original_current",
 "FROM clean.phase5_fids_allowed_query_v39 q",
 "JOIN clean.phase5_fids_physical_attempt_v39 a",
 " ON a.query_digest=q.query_digest AND a.manifest_sha256=q.manifest_sha256",
 "JOIN clean.phase5_fids_original_binding_v39 b",
 " ON b.query_digest=q.query_digest AND b.reservation_sha256=a.reservation_sha256",
 " AND b.manifest_sha256=q.manifest_sha256",
 "JOIN clean.fids_query_response r",
 " ON r.population_query_id=b.population_query_id",
 "WHERE q.manifest_sha256=$1 AND q.query_digest=$2"
].join(" ");
export const P5_STAGE14_PHYSICAL_MEMBER_SQL=[
 "SELECT p.population_query_id,p.analytic_identity_id,",
 "p.canonical_flight_instance_id,p.source_airport_icao,",
 "p.dep_airport_icao,p.population_role,p.scope_classification,",
 "p.codeshare_resolution_status,p.source_type,p.response_hash,",
 "p.provider_content_expired_at_utc,p.available_at,",
 "p.dep_scheduled_utc,p.population_member_id,",
 "p.flight_number,p.arr_airport_icao,p.query_direction",
 "FROM clean.flight_population p",
 "WHERE p.population_query_id=$1::uuid AND p.analytic_identity_id=$2",
 "ORDER BY p.available_at,p.id"
].join(" ");
export const P5_STAGE14_PREVIOUS_T24_SQL=[
 "SELECT selected_t_milestone_utc,selected_t_version,",
 "prediction_cutoff_utc,created_at,fids_response_hash",
 "FROM clean.flight_snapshots WHERE flight_instance_id=$1",
 "AND horizon='T-24h' AND prediction_state='PRE_DEPARTURE'",
 "AND frame_hash=$2 AND config_hash=$3",
 "ORDER BY created_at ASC"
].join(" ");
export const P5_STAGE24_REVIEWED_WITNESSED_T24_SQL=[
 "SELECT w.snapshot_id::text AS snapshot_id,",
 "s.id::text AS joined_snapshot_id,w.flight_instance_id,",
 "w.selected_t_version,w.fids_response_hash,w.source_query_digest,",
 "w.frame_hash,w.config_hash,w.selected_t_native_utc,",
 "w.t24_cutoff_utc,w.post_pre_commit_db_observed_at_utc,",
 "s.population_query_id AS source_t24_population_query_id,",
 "s.prediction_state AS snapshot_prediction_state,",
 "s.horizon AS snapshot_horizon",
 " FROM clean.phase5_t24_postcommit_witness_v39 w",
 " JOIN clean.flight_snapshots s ON s.id=w.snapshot_id",
 " WHERE w.flight_instance_id=$1 LIMIT 2"
].join(" ");
// Existing standalone absence predicates, in one SERIALIZABLE statement.
// Only booleans leave SQL; neither witness nor snapshot is substituted.
export const P5_STAGE14_STANDALONE_T24_ABSENCE_SQL=
 "SELECT EXISTS(SELECT id FROM clean.flight_snapshots WHERE flight_instance_id=$1 AND horizon='T-24h') AS has_t24, "+
 "EXISTS("+P5_STAGE24_REVIEWED_WITNESSED_T24_SQL+") AS has_witness";
function assertPermit(p:P5Stage14SingleFlightPrePermit,
 independentlyApprovedStandaloneProtocolSha256?:string):Date{
 if(!p||![p.manifestSha256,p.queryDigestSha256,
  p.expectedSourceResponseSha256,p.expectedReviewedReleaseSha256,
  p.expectedReviewedSourceRightsSha256,p.expectedProviderContractSha256,
  p.expectedEarlyDrawSha256,p.reviewedFrameSha256,p.reviewedConfigSha256,
  p.independentlyReviewedOperatingLegEvidenceSha256,
  p.independentlyReviewedNativeTEvidenceSha256,
  p.independentlyReviewedRunAndRetentionEvidenceSha256,
  p.frozenBuilderSha256].every(v=>typeof v==="string"&&SHA.test(v))||
  !UUID.test(p.expectedSourcePopulationQueryId??"")||
  !GITHUB.test(p.expectedGithubSourceRunId??"")||
  !ROLE.test(p.expectedRestrictedPreWriterRole??"")||
  !ID.test(p.flightInstanceId??"")||
  !SLOTS.includes(p.slot)||!HORIZONS.includes(p.horizon)||
  !/^[A-Z]{4}$/.test(p.airportIcao??"")||
  !Number.isInteger(p.runDayIndex)||p.runDayIndex<1||p.runDayIndex>31||
  !Number.isSafeInteger(p.maxPopulationStalenessSeconds)||
  p.maxPopulationStalenessSeconds<1||
  p.maxPopulationStalenessSeconds>86_400)
  hold("INDEPENDENT_PERMIT_IDENTITY_SCOPE_OR_SOURCE_RIGHTS_MISSING");
 const tier=p.identityEvidenceTier??"PROVIDER_NATIVE_OPERATING_LEG";
 if(tier==="PROVIDER_NATIVE_OPERATING_LEG"){
  if(p.externalNativeTPhysicalLegAndSourceUseReviewed!==true||
     p.externalConditionalScheduleSourceAndUseReviewed===true||
     p.reviewedProtocolAmendmentSha256!==undefined||
     p.reviewedStableServiceKeySha256!==undefined||
     p.expectedOperatorFlightNumber!==undefined||
     p.expectedDestinationIcao!==undefined||
     p.requireProspectiveConditionalSourceMarker!==undefined)
   hold("INDEPENDENT_PERMIT_IDENTITY_SCOPE_OR_SOURCE_RIGHTS_MISSING");
 }else if(tier==="CONDITIONAL_QUERY_FILTERED_SERVICE"){
  if(p.externalNativeTPhysicalLegAndSourceUseReviewed===true||
     p.externalConditionalScheduleSourceAndUseReviewed!==true||
     !SHA.test(p.reviewedProtocolAmendmentSha256??"")||
     !SHA.test(p.reviewedStableServiceKeySha256??"")||
     p.flightInstanceId!=="leg:g5a:"+p.reviewedStableServiceKeySha256||
     typeof p.expectedOperatorFlightNumber!=="string"||
     !/^[A-Za-z0-9 -]{3,24}$/.test(p.expectedOperatorFlightNumber)||
     !/^[A-Z]{4}$/.test(p.expectedDestinationIcao??"")||
     p.expectedDestinationIcao===p.airportIcao)
   hold("CONDITIONAL_PROTOCOL_OR_STABLE_SERVICE_KEY_UNAPPROVED");
 }else hold("UNKNOWN_IDENTITY_TIER_NOT_AUTHORIZED");
 // Preserve the original default refusal for all legacy callers.
 if(p.horizon!=="T-24h"&&!p.reviewedT24WitnessReceipt&&
    !p.reviewedStandaloneLaterNoT24)
  hold("LATER_HORIZON_REQUIRES_DURABLE_T24_AFTER_COMMIT_WITNESS");
 // A separately reviewed standalone later-only path is opt-in, never auto.
 decideP5LaterPreEvidencePath(p,independentlyApprovedStandaloneProtocolSha256);
 const frozen=instant(p.builderFrozenAtUtc,"FROZEN_BUILDER_UTC_INVALID");
 const native=instant(p.selectedTNativeUtc,"NATIVE_T_UTC_INVALID");
 if(!p.selectedTConfig||
   p.selectedTConfig.verifiedProviderNativeSchedule!==true||
   p.selectedTConfig.milestone!=="departure.scheduledTime.utc"||
   p.selectedTConfig.semanticsEvidenceSha256!==
      p.independentlyReviewedNativeTEvidenceSha256||
   !SHA.test(p.selectedTConfig.artifactHash??"")||
   !p.selectedTConfig.version?.trim()||
   frozen.getTime()>native.getTime()-PRE_HORIZON_OFFSET_MIN[p.horizon]*60_000)
    hold("NATIVE_T_SOURCE_SEMANTICS_OR_FROZEN_TRANSFORM_UNVERIFIED");
 return native;
}
/** Reuses the ORIGINAL Stage14 permit rules BEFORE a GitHub queue
 * task is irreversibly marked WRITE_STARTED_UNKNOWN. A DB source
 * JOIN and genuine rights review still happen in Stage14 itself.
 */
export function preflightP5Stage14ReviewedPermitV39(
 p:P5Stage14SingleFlightPrePermit,
 independentlyApprovedStandaloneProtocolSha256?:string
):string{
 return assertPermit(p,independentlyApprovedStandaloneProtocolSha256)
  .toISOString();
}

function exactSource(v:Record<string,unknown>,p:P5Stage14SingleFlightPrePermit,
 cutoff:Date,dbNow:Date,native:Date){
 const eq:Record<string,string|number>={
  manifest_sha256:p.manifestSha256,run_day_index:p.runDayIndex,
  slot_id:p.slot,horizon:p.horizon,airport_icao:p.airportIcao,
  github_run_id:p.expectedGithubSourceRunId,state:"ACTIVE",
  early_draw_sha256:p.expectedEarlyDrawSha256,
  reviewed_release_sha256:p.expectedReviewedReleaseSha256,
  rights_review_sha256:p.expectedReviewedSourceRightsSha256,
  provider_contract_sha256:p.expectedProviderContractSha256,
  attempt_run_id:p.expectedGithubSourceRunId,
  population_query_id:p.expectedSourcePopulationQueryId,
  original_response_hash:p.expectedSourceResponseSha256,
  fids_response_hash:p.expectedSourceResponseSha256,
  fids_airport_icao:p.airportIcao,bound_rights:p.expectedReviewedSourceRightsSha256
 };
 if(Object.entries(eq).some(([k,x])=>v[k]!==x)||
   v.original_current!==true||Number(v.normalized_members_count)<1)
   hold("MISSING_OR_CHANGED_AUTHENTIC_BOUND_ORIGINAL");
 if(p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"&&
   (p.requireProspectiveConditionalSourceMarker===true||process.env.V39_PHASE6_PROCESS_ARMED==="1")&&
   v.conditional_source_protocol_sha256!==p.reviewedProtocolAmendmentSha256)
   hold("CONDITIONAL_SOURCE_PROTOCOL_MARKER_NOT_BOUND");
 const start=dbTime(v.service_window_start_utc,"FRAME_START").getTime(),
  end=dbTime(v.service_window_end_utc,"FRAME_END").getTime();
 if(native.getTime()<start||native.getTime()>=end)
   hold("NATIVE_T_OUTSIDE_SIGNED_SOURCE_WINDOW");
 const reserved=dbTime(v.reserved_at,"RESERVED_AT").getTime(),
  retrieved=dbTime(v.fids_retrieval_utc,"SOURCE_RETRIEVED_AT").getTime(),
  persisted=dbTime(v.raw_persisted_at_utc,"SOURCE_PERSISTED_AT").getTime(),
  available=dbTime(v.source_available,"SOURCE_AVAILABLE_AT").getTime(),
  bound=dbTime(v.bound_at_utc,"SOURCE_BOUND_AT").getTime(),
  expires=dbTime(v.source_expires_at_utc,"SOURCE_EXPIRES_AT").getTime(),
  now=dbNow.getTime();
 if(reserved>retrieved||retrieved>persisted||persisted>available||
   available>bound||bound>now||available>cutoff.getTime()||
   expires<=now||expires<=cutoff.getTime()||
   expires>available+23*3600_000||
   cutoff.getTime()-available>p.maxPopulationStalenessSeconds*1000)
   hold("SOURCE_CLOCK_STALE_RIGHTS_OR_CUTOFF_INVALID");
 return {available,expires};
}
function strictMember(rows:Record<string,unknown>[],
 p:P5Stage14SingleFlightPrePermit,cutoff:Date,sourceAvailable:number){
 if(rows.length!==1)hold("AMBIGUOUS_OR_ABSENT_PHYSICAL_LEG_MEMBER");
 const m=rows[0];
 if(m.population_query_id!==p.expectedSourcePopulationQueryId||
    m.analytic_identity_id!==p.flightInstanceId||
    m.canonical_flight_instance_id!==p.flightInstanceId||
    m.source_airport_icao!==p.airportIcao||
    m.dep_airport_icao!==p.airportIcao||
    m.population_role!=="requested_airport_primary"||
    m.source_type!=="fids"||
    m.response_hash!==p.expectedSourceResponseSha256||
    m.provider_content_expired_at_utc!==null||
    !m.population_member_id)
   hold("PHYSICAL_OPERATING_LEG_SOURCE_PROVENANCE_NOT_QUALIFIED");
 if(p.identityEvidenceTier==="CONDITIONAL_QUERY_FILTERED_SERVICE"){
  // Reuse EXACT Phase4 G5A conditional status, never relabel physical.
  if(m.scope_classification!=="unknown"||
     m.codeshare_resolution_status!=="g5a_conditional_operator_composite_no_native_id"||
     !CONDITIONAL_G5A_ID.test(String(m.canonical_flight_instance_id??""))||
     m.flight_number!==p.expectedOperatorFlightNumber||
     m.arr_airport_icao!==p.expectedDestinationIcao||
     m.query_direction!=="Departure")
   hold("CONDITIONAL_SOURCE_SERVICE_SCOPE_NOT_QUALIFIED");
 }else if(m.scope_classification!=="confirmed_core"||
          m.codeshare_resolution_status!=="confirmed_operating_leg")
   hold("PHYSICAL_OPERATING_LEG_SOURCE_PROVENANCE_NOT_QUALIFIED");
 const member=dbTime(m.available_at,"MEMBER_AVAILABLE_AT").getTime();
 if(member<sourceAvailable||member>cutoff.getTime())
   hold("MEMBER_NOT_KNOWN_AT_OWN_CUTOFF");
 return member;
}
/** Reuse the unchanged Stage14 original and member checks for an
 * independent prospective source reread. Unlike the writer's due window,
 * this is intentionally earlier than actual PRE issuance; never writes. */
export function verifyP5Stage14SourceBindingForIndependentRead(p:P5Stage14SingleFlightPrePermit,source:Record<string,unknown>,members:Record<string,unknown>[],observedDbClock:Date){
 const native=instant(p.selectedTNativeUtc,"INDEPENDENT_NATIVE_T");
 if(!Object.hasOwn(PRE_HORIZON_OFFSET_MIN,p.horizon)||!Number.isSafeInteger(p.maxPopulationStalenessSeconds)||p.maxPopulationStalenessSeconds<1||p.maxPopulationStalenessSeconds>86400)hold("INDEPENDENT_HORIZON_SCOPE");
 const cutoff=new Date(native.getTime()-PRE_HORIZON_OFFSET_MIN[p.horizon]*60000);
 if(observedDbClock.getTime()>=cutoff.getTime())hold("INDEPENDENT_READ_AFTER_CUTOFF");
 const s=exactSource(source,p,cutoff,observedDbClock,native);
 strictMember(members,p,cutoff,s.available);
 return {sourceExpiresAtUtc:new Date(s.expires).toISOString(),cutoffUtc:cutoff.toISOString()};
}
function due(cutoff:Date,now:Date,p:P5Stage14SingleFlightPrePermit,timing?:P5CdProspectivePreTimingPolicyV1){
 // Only the independently authenticated, installed prospective profile
 // can change the later-horizon early boundary. T24 and its separate
 // postcommit witness retain their existing common legacy geometry.
 const state=timing?previewP5CdProspectivePreTiming(timing,p.manifestSha256,p.horizon,p.selectedTNativeUtc,now.toISOString()).status:
  classifyP5CdLegacyPreLeadMs(cutoff.getTime()-now.getTime());
 if(state==="MISSED")hold("MISSED_OWN_FLIGHT_PRE_CUTOFF_NO_BACKFILL");
 if(state==="EARLY")hold("FLIGHT_PRE_NOT_YET_DUE");
}
/**
 * One-source/one-flight/one-horizon transactional PRE. No batch grouping and
 * no retry after unknown COMMIT. Source joins are read on one SERIALIZABLE
 * snapshot; external legal/selected-T review cannot be inferred by code.
 */
export async function persistP5V0079SingleBoundFlightPre(
 pool:Pick<Pool,"connect">,p:P5Stage14SingleFlightPrePermit,
 options?:{
  independentlyApprovedStandaloneProtocolSha256?:string;
  disposableCdQueueFence?:P5CdDisposableQueueFence;
  realV0088QueueFenceCi?:P5CdV0088RealQueueCiFence;
  /** Same authenticated/installed V0124 profile in the existing strictly
   * local no-provider CI lane. Never a production timing override. */
  disposableProspectiveTimingPolicy?:P5CdProspectivePreTimingPolicyV1;
  /** Only reviewed GH main, signed roster, STOP-clear, separate Phase5/6 GO. */
  realV0088QueueFenceGh?:P5CdV0088RealQueueCiFence;
  /** Only from the already verified singleton T24 release/roster handoff. */
  authenticatedT24RosterSha256?:string;
  amendmentENativeRouteBoundCi?:true;
  amendmentENativeRouteBoundGh?:true;
  phase7PrePreservation?:Phase7PreIntegration;
 }
):Promise<P5Stage14SingleFlightPreResult>{
 const preserve=options?.phase7PrePreservation;
 // A live Phase6 writer cannot silently fall back to the old optional path.
 if(process.env.V39_PHASE6_PROCESS_ARMED==="1"&&!preserve)
  hold("P7_PHASE6_DURABLE_PRE_REQUIRED");
 if(options?.realV0088QueueFenceGh&&process.env.P5_CD_GH_PRE_MODE==="PHASE6_APPROVED")
  requirePhase7GhPreIntegration(process.env,p,preserve);
 const allowedCi=process.env.V39_P7_STAGE14_PRESERVATION_DISPOSABLE==="1"&&options?.realV0088QueueFenceCi!==undefined&&options.amendmentENativeRouteBoundCi===true&&process.env.GITHUB_ACTIONS==="true"&&process.env.DATABASE_URL==="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable"&&process.env.V39_PHASE6_PROCESS_ARMED==="0"&&process.env.ADB_AUTO_COLLECT==="0"&&!process.env.AERODATABOX_API_KEY&&!process.env.RAPIDAPI_KEY&&!process.env.AERODATABOX_WEBHOOK_SECRET;
 const allowedGh=options?.realV0088QueueFenceGh!==undefined&&options.amendmentENativeRouteBoundGh===true&&process.env.GITHUB_ACTIONS==="true"&&process.env.P6_PHASE7_PRE_PRESERVATION_POLICY_SHA256===preserve?.reviewSha256&&!!preserve;
 if(preserve&&!allowedCi&&!allowedGh)hold("P7_PRE_REQUIRES_SEPARATELY_COMMISSIONED_PRESERVATION");
 if(preserve&&(preserve.reader===pool||preserve.expectedReaderRole===p.expectedRestrictedPreWriterRole))hold("P7_PRE_REQUIRES_DISTINCT_READER");
 assertP5CdDisposableFenceArguments(options?.disposableCdQueueFence);
 assertP5CdV0088CiFence(options?.realV0088QueueFenceCi);
 assertP5ENativeRouteCi(options?.amendmentENativeRouteBoundCi);
 if(options?.realV0088QueueFenceGh &&
    (options.realV0088QueueFenceCi||options.disposableCdQueueFence||
     options.amendmentENativeRouteBoundCi))
  hold("CI_AND_GITHUB_QUEUE_FENCE_MUST_BE_DISJOINT");
 const release=validateP5CdGithubFence(options?.realV0088QueueFenceGh,
  options?.amendmentENativeRouteBoundGh===true,p.horizon,options?.authenticatedT24RosterSha256);
 const allowedT24TimingCi=p.horizon==="T-24h"&&options?.realV0088QueueFenceCi!==undefined&&
  process.env.V39_P5_CD_T24_QUEUE_REAL_PG16==="1"&&process.env.V39_P5_CD_V0088_STAGE14_CI==="1"&&
  process.env.GITHUB_ACTIONS==="true"&&process.env.DATABASE_URL==="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable"&&
  process.env.V39_PHASE6_PROCESS_ARMED==="0"&&process.env.ADB_AUTO_COLLECT==="0"&&
  !process.env.AERODATABOX_API_KEY&&!process.env.RAPIDAPI_KEY&&!process.env.AERODATABOX_WEBHOOK_SECRET;
 if(options?.disposableProspectiveTimingPolicy&&
    ((!allowedCi&&!allowedT24TimingCi)||options.realV0088QueueFenceGh||options.disposableCdQueueFence))
  hold("PROSPECTIVE_TIMING_CI_REQUIRES_LOCAL_LATER_PRESERVATION");
 const timing=release?.prospectiveTimingPolicy??options?.disposableProspectiveTimingPolicy;
 if(timing&&timing.manifestSha256!==p.manifestSha256)hold("PROSPECTIVE_TIMING_PACKET_MANIFEST_MISMATCH");
 // A real GH queue fence is not permission to invent the separate later
 // missing-T24 protocol at the writer boundary.
 if(options?.realV0088QueueFenceGh&&p.reviewedStandaloneLaterNoT24){
  const approved=release?selectP5StandaloneProtocolForPermit(p,release):undefined;
  if(!approved||approved!==options.independentlyApprovedStandaloneProtocolSha256)
   hold("GH_STANDALONE_PROTOCOL_NOT_IN_PROTECTED_RELEASE");
 }
 if(p.reviewedSupplementalFeatureBundle){
  const ci=options?.amendmentENativeRouteBoundCi===true&&
   process.env.V39_P5_E_SUPPLEMENT_CI==="1";
  const gh=options?.amendmentENativeRouteBoundGh===true&&
   options?.realV0088QueueFenceGh!==undefined&&
   process.env.P5_CD_GH_E_SUPPLEMENTAL_FEATURES_APPROVED==="1";
  if(!ci&&!gh)
   hold("SUPPLEMENTAL_FEATURE_PACKET_WITHOUT_SEPARATE_REVIEWED_RELEASE");
 }
 const native=assertPermit(p,options?.independentlyApprovedStandaloneProtocolSha256);
 const laterEvidence=decideP5LaterPreEvidencePath(
  p,options?.independentlyApprovedStandaloneProtocolSha256);
 // For T6/T90 Stage24 requires a *persisted* T24 V0081 witness in
 // the same serializable database view AND an externally reviewed Stage17
 // post-COMMIT readback receipt. Without both, no later-horizon PRE.
 // This is not an independent legal/native-T reviewer by itself.
 const cutoff=new Date(native.getTime()-PRE_HORIZON_OFFSET_MIN[p.horizon]*60_000);
 if(!pool||typeof pool.connect!=="function")hold("NO_RESTRICTED_PRE_WRITER");
 const c:PoolClient=await pool.connect();
 let beginAttempted=false,commitAttempted=false,commitAcknowledged=false,discard=false,identityLockRefused=false;
 // This diagnostic records only the actual failed boundary; it is not a
 // transaction receipt, independent preservation proof or retry authority.
 let postCommitBoundary:"SNAPSHOT_READBACK"|"PACKET_B_READBACK"|"RESULT_FINALIZATION"="SNAPSHOT_READBACK";
 let preserved:Phase7PreFragmentReceipt|undefined;
 try{
  beginAttempted=true;
  await c.query("BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE READ WRITE");
  // Same transaction-local limits in one acknowledged SQL round trip.
  await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'");
  const who=(await c.query(
   "SELECT current_database() AS db,current_user AS actor,"+
   "current_setting('transaction_read_only') AS ro,"+
   "clock_timestamp() AS at,pg_is_in_recovery() AS replica,"+
   "has_table_privilege(current_user,'clean.flight_snapshots','INSERT') AS can_pre,"+
   "has_table_privilege(current_user,'clean.flight_snapshots','UPDATE') AS can_update,"+
   "has_table_privilege(current_user,'clean.flight_snapshots','DELETE') AS can_delete,"+
   "has_table_privilege(current_user,'clean.phase5_fids_allowed_query_v39','INSERT') AS can_source,"+
   "COALESCE(has_table_privilege(current_user,"+
   "to_regclass('clean.phase5_t24_postcommit_witness_v39'),"+
   "'SELECT'),false) AS can_t24_witness"
  )).rows[0];
  if(who?.db!=="neondb"||who.actor!==p.expectedRestrictedPreWriterRole||
    who.ro!=="off"||who.replica!==false||
    who.can_pre!==true||who.can_update!==false||who.can_delete!==false||
    who.can_source!==false||
    (p.horizon!=="T-24h"&&who.can_t24_witness!==true))
   hold("WRONG_RESTRICTED_PRE_ONLY_DB_ROLE");
  const first=dbTime(who.at,"DB_NOW_INITIAL");
  if(timing){
   // Reuse the existing restricted V0124 function; no raw table grant,
   // new policy or inference from a claimed row. Verify once inside the
   // same serializable writer transaction before the existing task fence.
   const installed=await c.query("SELECT clean.phase5_cd_pre_timing_profile_matches_v39($1,$2,$3,$4,$5) AS ok"+
    (p.horizon==="T-24h"?",to_regprocedure('clean.phase5_cd_t24_witness_profile_v39(bigint,text)') IS NOT NULL AS t24_witness_timing_installed":""),
    [timing.manifestSha256,timing.protocolSha256,timing.policySha256,timing.reviewSha256,timing.reviewerFingerprintSha256]);
   if(installed.rowCount!==1||installed.rows[0]?.ok!==true)hold("PROSPECTIVE_TIMING_PROFILE_NOT_INSTALLED_OR_MISMATCHED");
   if(p.horizon==="T-24h"&&installed.rows[0]?.t24_witness_timing_installed!==true)
    hold("PROSPECTIVE_T24_WITNESS_TIMING_NOT_INSTALLED");
  }
  due(cutoff,first,p,timing);
  let lastWriteClock=first.getTime();
  const checkWriteClock=(observed:Date)=>{
   if(observed.getTime()<lastWriteClock)hold("PRE_WRITE_CLOCK_REGRESSION");
   due(cutoff,observed,p,timing);lastWriteClock=observed.getTime();
  };
  // One flight/horizon can have multiple overlapping FIDS observations.
  // Serialize the PRE identity, never turn a second observation into a
  // duplicate or an accidental revised-T PRE.
  try{
   await c.query("SELECT pg_advisory_xact_lock(hashtext('p5-one-flight-pre'),"+
    "hashtext($1))",[p.flightInstanceId+"|"+p.horizon]);
  }catch(e){
   // Only this exact per-identity lock, not a shared table/role/source
   // lock or generic cancellation, can be a local contention outcome.
   identityLockRefused=(e as {code?:unknown})?.code==="55P03";
   throw e;
  }
  // C+D proof: take and keep the exact task-row fence lock in this SAME
  // SERIALIZABLE transaction before any PRE source read / INSERT.
  // Claim/reclaim UPDATE must wait; stale generation cannot write.
  if(options?.disposableCdQueueFence)
   await assertP5CdSameTxGuard(c,p,options.disposableCdQueueFence,cutoff);
  if(options?.realV0088QueueFenceCi)
   await assertP5CdV0088RealSameTx(c,p,options.realV0088QueueFenceCi,cutoff);
  if(options?.realV0088QueueFenceGh)
   await assertP5CdV0088RealSameTx(c,p,options.realV0088QueueFenceGh,cutoff);
  const sources=(await c.query(P5_STAGE14_BOUND_SOURCE_SQL,
   [p.manifestSha256,p.queryDigestSha256])).rows as Record<string,unknown>[];
  if(sources.length!==1)hold("NO_UNIQUE_BOUND_PROVIDER_SOURCE");
  const source=exactSource(sources[0],p,cutoff,first,native);
  const members=(await c.query(P5_STAGE14_PHYSICAL_MEMBER_SQL,
   [p.expectedSourcePopulationQueryId,p.flightInstanceId])).rows;
  strictMember(members,p,cutoff,source.available);
  const version=p.selectedTConfig.milestone+":"+
    p.selectedTConfig.version+":"+p.selectedTConfig.artifactHash;
  if(p.horizon!=="T-24h"){
   if(laterEvidence==="STANDALONE_ASOF_LATER_MISSING_T24"){
    // Never pretend T24 existed or downgrade an ambiguous T24 snapshot.
    // Retain the same bound-source and protected native cutoff checks.
    const absence=await c.query(P5_STAGE14_STANDALONE_T24_ABSENCE_SQL,[p.flightInstanceId]);
    if(absence.rowCount!==1||absence.rows.length!==1||
       absence.rows[0]?.has_t24!==false||absence.rows[0]?.has_witness!==false)
     hold("MISSING_T24_FALLBACK_BLOCKED_BY_EXISTING_T24_OR_WITNESS");
    if(!members[0].dep_scheduled_utc||
       dbTime(members[0].dep_scheduled_utc,
        "STANDALONE_FIRST_NATIVE_T").getTime()!==native.getTime())
     hold("MISSING_T24_FALLBACK_NATIVE_T_NOT_SOURCE_BOUND");
   }else{
   const row=(await c.query(P5_STAGE24_REVIEWED_WITNESSED_T24_SQL,
     [p.flightInstanceId])).rows;
   if(row.length!==1)
     hold("NO_UNIQUE_PERSISTED_T24_WITNESS_AND_SNAPSHOT");
   // Stage17 output receipt must have been separately archived/reviewed.
   // A caller-supplied hash or timestamp does not authenticate itself.
   verifyP5Stage24WitnessedFrozenT(
     row[0],p.reviewedT24WitnessReceipt!,{
       flightInstanceId:p.flightInstanceId,
       selectedTNativeUtc:p.selectedTNativeUtc,
       expectedSelectedTVersion:version,
       expectedFrameSha256:p.reviewedFrameSha256,
       expectedConfigSha256:p.reviewedConfigSha256,
       cutoffUtc:cutoff.toISOString(),horizon:p.horizon
     });
   }
  }else{
   // The source's provider-native first T is independently authenticated,
   // not an inferred actual runway event or later schedule revision.
   if(!members[0].dep_scheduled_utc||
     dbTime(members[0].dep_scheduled_utc,"NATIVE_SCHEDULE_RECORD").getTime()!==
       native.getTime())
     hold("FIRST_NATIVE_T_MUST_MATCH_QUALIFIED_SOURCE_SCHEDULE");
  }
  // Under the same per-identity lock and exact source/witness checks,
  // reject a duplicate before compiling features or preparing Packet B.
  // The immutable identity, not the proposed revised cutoff, is the key.
  const already=(await c.query(
    "SELECT id FROM clean.flight_snapshots WHERE flight_instance_id=$1"+
    " AND horizon=$2 AND prediction_state='PRE_DEPARTURE' LIMIT 2",
    [p.flightInstanceId,p.horizon])).rows;
  if(already.length!==0)hold("EXISTING_PRE_NEVER_OVERWRITE_OR_RETCON");
  const eRoute=(options?.amendmentENativeRouteBoundCi===true||
   options?.amendmentENativeRouteBoundGh===true)
   ? selectP5EStage14BoundRouteFeatures({
      flightInstanceId:p.flightInstanceId,horizon:p.horizon,
      selectedNativeTUtc:p.selectedTNativeUtc,
      cutoffUtc:cutoff.toISOString(),issuedAtUtc:first.toISOString(),
      expectedOriginalResponseSha256:p.expectedSourceResponseSha256,
      expectedPopulationQueryId:p.expectedSourcePopulationQueryId,
      originalSourceUseIndependentlyReviewedOutsideThisFunction:true,
      normalizedMember:members[0]
    }).features
   : [];
  const extras=p.reviewedSupplementalFeatureBundle?
   selectP5EReviewedSupplementalFeatures({
    flightInstanceId:p.flightInstanceId,horizon:p.horizon,
    selectedNativeTUtc:p.selectedTNativeUtc,
    cutoffUtc:cutoff.toISOString(),issuedAtUtc:first.toISOString(),
    sourceOriginalSha256:p.expectedSourceResponseSha256,
    sourcePopulationQueryId:p.expectedSourcePopulationQueryId,
    memberAvailableAtUtc:dbTime(members[0].available_at,
     "SUPPLEMENT_MEMBER_CLOCK").toISOString(),
    originIcao:members[0].dep_airport_icao,
    destinationIcao:typeof members[0].arr_airport_icao==="string"?
     members[0].arr_airport_icao:null,
    bundle:p.reviewedSupplementalFeatureBundle
   }).features:[];
  // No optional weather/ADSB feature is allowed to suppress a real source-
  // covered PRE. Separate feature owner may materialize only lawful as-of
  // features and must be frozen before the prediction cutoff.
  const built=buildPreSnapshot({
   flightInstanceId:p.flightInstanceId,
   populationQueryId:p.expectedSourcePopulationQueryId,
   populationMemberAtCutoff:true,
   populationObservationAvailableAtUtc:new Date(Math.max(
     source.available,dbTime(members[0].available_at,"MEMBER_AT").getTime())),
   horizonEligible:true,horizon:p.horizon,
   selectedTMilestoneUtc:native,selectedTVersion:version,
   predictionCutoffUtc:cutoff,
   features:[...eRoute,...extras],frameHash:p.reviewedFrameSha256,
   configHash:p.reviewedConfigSha256,
   fidsResponseHash:p.expectedSourceResponseSha256,
   scheduleVersion:null
  });
  if(built.status!=="snapshot")
    throw Error("REFUSED_P5_STAGE14_PRE_PRE_BUILDER_SOURCE_ELIGIBILITY_BLOCKED");
  const checkBeforeInsert=async()=>checkWriteClock(dbTime((await c.query("SELECT clock_timestamp() AS at"))
    .rows[0]?.at,"DB_BEFORE_INSERT"));
  let insertedSnapshotId:string|undefined;
  if(preserve){
   let proof:Phase7VerifiedPreFieldProof|undefined;
   if((options?.realV0088QueueFenceGh&&process.env.P5_CD_GH_PRE_MODE==="PHASE6_APPROVED")||(allowedCi&&preserve.signedSeparateFieldProof!==undefined)){
    proof=verifyPhase7SignedPreFieldProof(process.env,p,preserve.reviewSha256,preserve.dispositions,preserve.signedSeparateFieldProof);
    const fields=verifyPhase7SelectedFieldProofs(proof,[...eRoute,...extras],first.toISOString(),new Date(source.expires).toISOString());
    if(fields.length!==preserve.separatelyVerifiedFields.length||fields.some(f=>!preserve.separatelyVerifiedFields.includes(f)))hold("P7_FIELD_LIST_DRIFT");
   }
   preserved=await persistPhase7BoundPreFragmentInTransaction(c,{preparedFragment:proof?.preparedFragment,contract:preserve.contract,profile:preserve.profile,dispositions:preserve.dispositions,review:preserve.review,reviewSha256:preserve.reviewSha256,separatelyVerifiedFields:preserve.separatelyVerifiedFields,manifestSha256:p.manifestSha256,queryDigestSha256:p.queryDigestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,insertSnapshot:async()=>{
     await checkBeforeInsert();
     const id=await persistPreSnapshot(c,built.snapshot,true);
     if(id===null)return hold("PRE_ALREADY_COMMITTED_OR_INSERT_FAILED");
     insertedSnapshotId=id;
     return id;
    },runDayIndex:p.runDayIndex,selectedNativeTUtc:p.selectedTNativeUtc,cutoffUtc:cutoff.toISOString(),issuedAtUtc:first.toISOString(),sourceExpiresAtUtc:new Date(source.expires).toISOString(),horizon:p.horizon,features:[...eRoute,...extras]});
  }else{
   await checkBeforeInsert();
   const inserted=await persistPreSnapshot(c,built.snapshot);
   if(inserted!==1)hold("PRE_ALREADY_COMMITTED_OR_INSERT_FAILED");
  }
  // The actual V0088 fence remains in the same serializable transaction.
  // Recheck the existing locked task and observe its clock AFTER the
  // recheck, in one SQL round trip rather than timing before another call.
  const finalFence=options?.realV0088QueueFenceCi??options?.realV0088QueueFenceGh;
  if(finalFence&&options?.disposableCdQueueFence)
   await assertP5CdSameTxGuard(c,p,options.disposableCdQueueFence,cutoff);
  const immediatelyBeforeCommit=finalFence?
   dbTime(await assertP5CdV0088RealSameTx(c,p,finalFence,cutoff,true),"DB_BEFORE_COMMIT"):
   dbTime((await c.query("SELECT clock_timestamp() AS at")).rows[0]?.at,"DB_BEFORE_COMMIT");
  checkWriteClock(immediatelyBeforeCommit);
  if(immediatelyBeforeCommit.getTime()+COMMIT_MARGIN_MS>cutoff.getTime())
   hold("PRE_COMMIT_MARGIN_NOT_PROTECTED");
  // Preserve the historical disposable-only proof path unchanged.
  if(!finalFence&&options?.disposableCdQueueFence)
   await assertP5CdSameTxGuard(c,p,options.disposableCdQueueFence,cutoff);
  commitAttempted=true;
  await c.query("COMMIT");commitAcknowledged=true;
  // Before-COMMIT clock is NOT durable-commit evidence. Confirm the
  // persisted immutable row and DB clock after the COMMIT was acknowledged.
  // If COMMIT succeeded but post-commit proof is unavailable or late,
  // keep the durable row and HOLD scientific acceptance; never blindly retry.
  const confirmed=await c.query(
   "SELECT clock_timestamp() AS readback_at,id::text AS id,"+
   "population_member_id IS NOT NULL AS has_member,created_at,"+
   "selected_t_milestone_utc,selected_t_version,"+
   "population_query_id,fids_response_hash,prediction_cutoff_utc"+
   " FROM clean.flight_snapshots WHERE flight_instance_id=$1"+
   " AND horizon=$2 AND prediction_cutoff_utc=$3"+
   " AND prediction_state='PRE_DEPARTURE' LIMIT 2",
   [p.flightInstanceId,p.horizon,cutoff]
  );
  const checked=confirmed.rows[0];
  const post=dbTime(checked?.readback_at,"POST_COMMIT_DB_CLOCK");
  if(confirmed.rowCount!==1||
    !/^[1-9][0-9]{0,17}$/.test(checked?.id??"")||
    (preserved!==undefined&&checked?.id!==insertedSnapshotId)||
    checked?.has_member!==true||
    checked?.population_query_id!==p.expectedSourcePopulationQueryId||
    checked?.fids_response_hash!==p.expectedSourceResponseSha256||
    checked?.selected_t_version!==version||
    dbTime(checked?.selected_t_milestone_utc,"POST_COMMIT_T").getTime()!==
       native.getTime()||
    dbTime(checked?.prediction_cutoff_utc,"POST_COMMIT_CUTOFF").getTime()!==
       cutoff.getTime()||
    post.getTime()<immediatelyBeforeCommit.getTime()||
    dbTime(checked?.created_at,"POST_COMMIT_CREATED_AT").getTime()>post.getTime()||
    post.getTime()>=cutoff.getTime())
    hold("POST_COMMIT_LATE_OR_UNVERIFIED_QUARANTINE_NO_RETRY");
  if(preserved&&preserve){
   postCommitBoundary="PACKET_B_READBACK";
   await verifyPhase7PreFragmentReadback(preserve.reader,preserve.expectedReaderRole,preserved);
  }
  postCommitBoundary="RESULT_FINALIZATION";
  const result:P5Stage14SingleFlightPreResult={
   schema:"v39.phase5.stage14.single-bound-flight-pre-writer.v1",
   status:"ONE_SOURCE_BOUND_PROSPECTIVE_PRE_SAVED_NOT_SCIENTIFIC_FREEZE",
   identityEvidenceTier:p.identityEvidenceTier??"PROVIDER_NATIVE_OPERATING_LEG",
   conditionalServiceCertifiedPhysicalLeg:false,
   runDayIndex:p.runDayIndex,slot:p.slot,horizon:p.horizon,
   cutoffUtc:cutoff.toISOString(),
   boundPopulationQueryId:p.expectedSourcePopulationQueryId,
   committedSnapshotId:checked.id as string,
   sourceOriginalCommittedBeforeFlightCutoff:true,
   flightPreCommittedBeforeOwnCutoff:true,
   postCommitDatabaseReadbackVerified:true,
   postCommitDbClockAtUtc:post.toISOString(),
   preSnapshotsInserted:1,providerCalls:0,alertCreates:0,
   ...(preserved?{phase7DerivedPreFragmentIndependentlyVerified:true as const}:{}),
   authenticPersistedT24WitnessAnchoredForLaterHorizon:
    laterEvidence==="WITNESSED_T24_LATER",
   laterPreEvidenceTier:laterEvidence,
   missingT24ExplicitlyRecordedWithoutBackfill:
    laterEvidence==="STANDALONE_ASOF_LATER_MISSING_T24",
   externalNativeTIndependentlyAuthenticatedByThisFunction:false,
   externalPhysicalOperatingLegIndependentlyAuthenticatedByThisFunction:false,
   providerRightsIndependentlyCertifiedByThisFunction:false,
   actualOnlyWheelsOffAndOutcomeCertified:false,
   phase5FreezePassed:false,phase6PaidGo:false
  };
  return timing&&p.horizon==="T-24h"?Object.defineProperty(result,"privateProspectiveTimingPolicy",{value:timing,enumerable:false}):result;
 }catch(e){
  if(beginAttempted&&!commitAttempted){
   // PostgreSQL 40001 from a pre-COMMIT statement aborts this transaction.
   // A *confirmed* ROLLBACK allows a separately reviewed queue owner to
   // consider a bounded fresh attempt AFTER read-only snapshot reconciliation.
   // If the ROLLBACK acknowledgment is lost, quarantine instead of guessing.
   let rollbackAcknowledged=false;
   try{await c.query("ROLLBACK");rollbackAcknowledged=true;}catch{discard=true;}
   if(!rollbackAcknowledged){
    if((e as {code?:unknown})?.code==="40001")hold("SERIALIZATION_ROLLBACK_UNACKNOWLEDGED_QUARANTINE");
    hold("PRE_ROLLBACK_UNACKNOWLEDGED_QUARANTINE");
   }
   if(identityLockRefused&&(e as {code?:unknown})?.code==="55P03")throw new P5Stage14ConfirmedIdentityLockAbort();
   if((e as {code?:unknown})?.code==="40001")throw new P5Stage14ConfirmedPrecommitSerializationAbort();
  }
  if(commitAttempted){
   // A SQLSTATE 40001 *returned by the PostgreSQL server on COMMIT*
   // definitively aborts the whole serializable transaction. In contrast,
   // a network/timeout/lost ACK or post-COMMIT readback failure has no
   // reliable COMMIT outcome; those always retain the original HOLD.
   if(!commitAcknowledged&&(e as {code?:unknown})?.code==="40001"){
    let rollbackAcknowledged=false;
    try{await c.query("ROLLBACK");rollbackAcknowledged=true;}catch{discard=true;}
    if(!rollbackAcknowledged)
     hold("COMMIT_40001_ROLLBACK_UNACKNOWLEDGED_QUARANTINE");
    throw new P5Stage14ConfirmedCommitSerializationAbort();
   }
   discard=true;
   // Preserve the historical terminal HOLD text and existing quarantine
   // semantics. Never emit the original driver error, SQL or identity.
   throw Object.assign(new Error("REFUSED_P5_STAGE14_PRE_POST_COMMIT_PROOF_MISSING_OR_AMBIGUOUS_QUARANTINE_NO_RETRY"),{
    code:commitAcknowledged?"P5_STAGE14_"+postCommitBoundary+"_UNVERIFIED":"P5_STAGE14_COMMIT_ACK_UNCERTAIN"
   });
  }
  throw e;
 }finally{c.release(discard?true:undefined);}
}
