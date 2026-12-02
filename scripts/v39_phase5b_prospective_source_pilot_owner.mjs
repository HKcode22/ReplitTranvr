#!/usr/bin/env node
/** Owner-only first-window SOURCE pilot on an exact existing signed day plan.
 * The owner reads planning/ledger metadata and dispatches at most four
 * existing one-GET children. The children remain the independent Ed25519,
 * policy, rights, budget, original-clock and PRE/P7 authority. This helper
 * never signs, rewrites a packet, changes an enable flag, or reads a secret.
 * A durable intent precedes the first POST; any restart is read-only.
 */
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {spawnSync} from "node:child_process";
import {closeSync,constants,existsSync,fstatSync,fsyncSync,lstatSync,mkdirSync,openSync,readFileSync,writeFileSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {validateP6DayEpochIndexBytes} from "../server/lib/disruption/phase6DayEpochSignedIndexOnce_v39.mjs";

export const PILOT_REPO="HKcode22/ReplitTranvr";
export const PILOT_WORKFLOW="phase5-one-signed-day-source-child-dispatch.yml";
export const PILOT_MANIFEST="a596feb9b3d8a1d75c8856a2f2f6bc559a87d58fd18132bbfa0f48428965118e";
export const PILOT_PLAN_SHA256="a2d75b5dc24ffab21cd21368ea2864cfffa905aaa3b5e0cefa9a733bab857a69";
export const PILOT_PLAN_PATH="data-collection/phase5/planning/phase6-source-day-05.json";
export const PILOT_DAY8_PLAN_SHA256="5827f74d34db031728ad29b2ea1a98dd548affc82aeb234a4b2993ace5a16dfb";
export const PILOT_DAY8_PLAN_PATH="data-collection/phase5/planning/phase6-source-day-08.json";
export const PILOT_DAY6_PLAN_PATH="data-collection/phase5/planning/phase6-source-day-06.json";
export const PILOT_DAY6_PLAN_SHA256="3dc1c0ad87a94736da7740a7b24cc13d76a009695e826c79ac5b87272e83a726";
export const PILOT_DAY7_PLAN_PATH="data-collection/phase5/planning/phase6-source-day-07.json";
export const PILOT_DAY7_PLAN_SHA256="2de31ff014ab83661b37112c03674b31b5dac728b0531f30c6521eeab29903fd";
export const PILOT_CALENDAR="55ea0dd4b50d43af11af65a1e2910928e98a731ffa5efdeda7eee98ac451077b";
// Earlier original windows are assessment-only. Neither a plan byte match
// nor a pristine DB query confers a new pilot allocation or dispatch permit.
const assessmentOnly=day=>day===6||day===7;
const DAY_PLANS=Object.freeze({
 5:Object.freeze({path:PILOT_PLAN_PATH,sha256:PILOT_PLAN_SHA256,serviceStartUtc:"2026-11-30T16:00:00.000Z",templateCount:288,
  horizonCount:96,preparationOpensUtc:"2026-11-29T03:45:00.000Z"}),
 6:Object.freeze({path:PILOT_DAY6_PLAN_PATH,sha256:PILOT_DAY6_PLAN_SHA256,serviceStartUtc:"2026-12-01T20:00:00.000Z",templateCount:192,
  horizonCount:64,preparationOpensUtc:null}),
 7:Object.freeze({path:PILOT_DAY7_PLAN_PATH,sha256:PILOT_DAY7_PLAN_SHA256,serviceStartUtc:"2026-12-02T00:00:00.000Z",templateCount:192,
  horizonCount:64,preparationOpensUtc:null}),
 8:Object.freeze({path:PILOT_DAY8_PLAN_PATH,sha256:PILOT_DAY8_PLAN_SHA256,serviceStartUtc:"2026-12-03T04:00:00.000Z",templateCount:192,
  horizonCount:64,preparationOpensUtc:"2026-12-01T16:00:00.000Z"})
});
// These are already commissioned independent nonpaid schedules. A paid
// SOURCE must not be admitted into a disabled preservation chain. No flag
// is changed here, and historical readback remains available if one stops.
export const PILOT_PRE_REQUIRED_FLAGS=Object.freeze({P6_PRIVATE_LATER_ENROLL_ENABLED:"1",P6_PRIVATE_LATER_ENROLL_SCHEDULE_ENABLED:"1",
 P6_PRIVATE_T24_ENROLL_ENABLED:"1",P6_PRIVATE_T24_ENROLL_SCHEDULE_ENABLED:"1",P6_PRIVATE_CURRENT_PRE_SCHEDULE_ENABLED:"1",
 P5_CD_GH_PRE_SCHEDULE_ENABLED:"1",P6_PRIVATE_T24_EXECUTION_ENABLED:"1",P5_CD_GH_T24_SCHEDULE_ENABLED:"1",P6_T24_CUSTODY_ENABLED:"1"});
const ROOT="repos/"+PILOT_REPO,OWNER="HKcode22",SLOTS=["HUB","MID_A","MID_B","REGIONAL"];
const HORIZONS=["T-24h","T-6h","T-90m"],MODES=["INSPECT","DISPATCH_FIRST_WINDOW_ONCE","RECONCILE_PRIOR_INTENT_READONLY","READBACK"];
const SHA=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.exec(x)?.[0]===x;
const CODE=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.exec(x)?.[0]===x;
const ID=x=>Number.isSafeInteger(x)&&x>0;
const COUNT=x=>Number.isSafeInteger(x)&&x>=0;
const digest=b=>createHash("sha256").update(b).digest("hex");
const hold=why=>{throw Error("HOLD_P5B_PROSPECTIVE_PILOT_"+why);};
function ms(x){const s=x instanceof Date?x.toISOString():x;if(typeof s!=="string"||!Number.isFinite(Date.parse(s))||new Date(s).toISOString()!==s)hold("CLOCK");return Date.parse(s);}
const iso=x=>new Date(ms(x)).toISOString();
function hidden(result,key,value){Object.defineProperty(result,key,{value,enumerable:false,writable:false});return Object.freeze(result);}
/** CLI production boundary only. The injected reader below remains usable by
 * the actual disposable PG16 contract fixture without production credentials. */
export function prospectivePilotProductionDatabaseUrl(env){
 if(env.GITHUB_ACTIONS==="true"||env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0"||
  env.V39_PHASE6_OWNER_APPROVED!=="0"||env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
  [env.AERODATABOX_API_KEY,env.RAPIDAPI_KEY,env.AERODATABOX_WEBHOOK_SECRET,env.V39_DATABASE_RUNTIME_URL].some(Boolean))hold("OWNER_NO_PROVIDER_SCOPE");
 let u;try{u=new URL(env.DATABASE_URL??"");}catch{hold("EXISTING_OWNER_TLS");}
 if(!["postgres:","postgresql:"].includes(u.protocol)||decodeURIComponent(u.username)!=="neondb_owner"||!u.password||
  !u.hostname.endsWith(".neon.tech")||u.pathname!=="/neondb"||u.hash||
  u.searchParams.getAll("sslmode").length!==1||!["require","verify-full"].includes(u.searchParams.get("sslmode"))||
  [...u.searchParams.keys()].some(k=>!["sslmode","channel_binding","connect_timeout","application_name"].includes(k)))hold("EXISTING_OWNER_TLS");
 u.searchParams.set("sslmode","verify-full");return u.toString();
}
function jsonBytes(b,max,expected){
 if(!Buffer.isBuffer(b)||b.length<80||b.length>max||!SHA(expected)||digest(b)!==expected)hold("EXACT_PLANNING_BYTES");
 try{return JSON.parse(b.toString("utf8"));}catch{hold("PLANNING_JSON");}
}

/** Public frozen planning metadata only; never choose airports or move time. */
// Only the explicitly owner-authorized distinct original r3. Never
// reinterpret the retired r1, select arbitrary clocks or automatically fall back.
export const DAY8_R3_TEST="DAY8_T24_R3";
export const DAY8_R3_T6="DAY8_T6_R3";
export const DAY8_R3_T90="DAY8_T90_R3";
const R3_WAVES=Object.freeze({
 [DAY8_R3_TEST]:Object.freeze({horizon:"T-24h",at:"2026-12-02T04:15:00.000Z",prior:[]}),
 [DAY8_R3_T6]:Object.freeze({horizon:"T-6h",at:"2026-12-02T22:15:00.000Z",prior:[DAY8_R3_TEST]}),
 [DAY8_R3_T90]:Object.freeze({horizon:"T-90m",at:"2026-12-03T02:45:00.000Z",prior:[DAY8_R3_TEST,DAY8_R3_T6]})
});
export const isDistinctR3Wave=x=>typeof x==="string"&&Object.hasOwn(R3_WAVES,x);
export const DAY8_R3_MAIN="1ac2bc800b470ff70be70fee234cf8789a2b5eba";
const DAY8_R3_SOURCE_PIN="2367eab27f4f61e02ba4ca4ab33bf934ba5aaa5f";
const DAY8_R3_OLD_MAIN="3984639013b4672e0fa4690c8e5b0eb78f91a453";
const DAY8_R3_OLD_REVIEW="0f6b1171d35123dabd87978a4cfe297895ff60b590a8935de4f734fbc6a1d087";
export function readProspectivePilotScope(horizon,bytes,runDayIndex=5,wave){
 if(wave!==undefined&&(!isDistinctR3Wave(wave)||runDayIndex!==8||horizon!==R3_WAVES[wave].horizon))hold("EXPLICIT_DISTINCT_TEST_SCOPE");
 const plan=DAY_PLANS[runDayIndex];if(!plan)hold("UNSUPPORTED_SIGNED_DAY");
 const p=jsonBytes(bytes??readFileSync(plan.path),500000,plan.sha256);
 if(!HORIZONS.includes(horizon)||p.schema!=="v39.phase6.reviewed-future-day-source-plan.v1"||p.runDayIndex!==runDayIndex||
    p.expectedServiceStartUtc!==plan.serviceStartUtc||!Array.isArray(p.templates)||p.templates.length!==plan.templateCount)hold("FROZEN_DAY"+runDayIndex+"_PLAN");
 const all=p.templates.filter(t=>t.horizon===horizon),first=isDistinctR3Wave(wave)?Date.parse(R3_WAVES[wave].at):Math.min(...all.map(t=>ms(t.scheduledRequestUtc)));
 const refresh=isDistinctR3Wave(wave)?"r3":"r1";
 const four=all.filter(t=>ms(t.scheduledRequestUtc)===first);
 if(all.length!==plan.horizonCount||four.length!==4||new Set(four.map(t=>t.slot)).size!==4||four.some(t=>
   t.runDayIndex!==runDayIndex||!SLOTS.includes(t.slot)||t.maxAttempts!==1||t.apiUnitsPerAttempt!==2||
   t.providerQueryDirection!=="Departure"||t.serviceWindowStartUtc!==p.expectedServiceStartUtc||t.serviceWindowEndUtc!==four[0].serviceWindowEndUtc||
   typeof t.queryKey!=="string"||t.queryKey!==`p6.d${runDayIndex}.${t.slot}.${horizon}.s1.p1.${refresh}`))hold("ORIGINAL_FIRST_FOUR_SLOT_WINDOW");
 if(ms(four[0].serviceWindowEndUtc)<=ms(p.expectedServiceStartUtc))hold("ORIGINAL_FIRST_FOUR_SLOT_WINDOW");
  const scope={schema:"v39.phase5b.prospective-source-first-window.v1",runDayIndex,horizon,manifestSha256:PILOT_MANIFEST,
  planSha256:plan.sha256,preparedTemplateCount:plan.templateCount,serviceStartUtc:p.expectedServiceStartUtc,serviceWindowEndUtc:four[0].serviceWindowEndUtc,plannedDispatchUtc:new Date(first).toISOString(),
  preparationOpensUtc:plan.preparationOpensUtc,
  prearmOpensUtc:new Date(first-90*60000).toISOString(),prearmClosesUtc:new Date(first-15*60000).toISOString(),
  maximumChildDispatches:4,maximumApiUnits:8,queryKeys:four.map(t=>t.queryKey).sort(),
  ...(assessmentOnly(runDayIndex)?{readOnlyAssessment:true}:{}),...(isDistinctR3Wave(wave)?{originalWave:wave}:{})};
 return Object.freeze(scope);
}
function checkScope(s){
 const exact=readProspectivePilotScope(s?.horizon,undefined,s?.runDayIndex,s?.originalWave);
 if(JSON.stringify(s)!==JSON.stringify(exact))hold("SCOPE_DRIFT");
 return s;
}
export function projectProspectivePilotReadiness(scope,rows,observedAtUtc,drawCount,preparedCount){
 checkScope(scope);const now=ms(observedAtUtc);
 if(![0,4].includes(drawCount)||!COUNT(preparedCount)||preparedCount>scope.preparedTemplateCount||!Array.isArray(rows)||rows.length>4)hold("DRAW_OR_QUERY_COUNT");
 if(rows.length===0){
  if(preparedCount!==0)hold("PARTIAL_PREPARED_FIRST_WINDOW");
  // No rows after the immutable prearm deadline are a missed opportunity,
  // not an indefinite preparation wait or a reason to manufacture a draw.
  if(now>ms(scope.prearmClosesUtc))return {status:"MISSED_ORIGINAL_PREARM_WINDOW_NO_BACKFILL",
   observedAtUtc:iso(observedAtUtc),preparedCount,drawCount,unusedQueries:null,
   missingReason:drawCount===0?"ORIGINAL_DRAW_MISSING":"ORIGINAL_PREPARATION_MISSING",
   nextEligibleAtUtc:null,eligibleForDispatch:false};
  return {status:drawCount===0?"WAIT_ORIGINAL_EARLY_DRAW":"WAIT_ORIGINAL_DAY_PREPARATION",observedAtUtc:iso(observedAtUtc),preparedCount,drawCount,
   nextEligibleAtUtc:scope.preparationOpensUtc,eligibleForDispatch:false};
 }
 if(drawCount!==4||preparedCount!==scope.preparedTemplateCount||rows.length!==4)hold("INCOMPLETE_ORIGINAL_DAY_PREPARATION");
 const seen=new Set(),keys=new Set();let unused=0;
 for(const r of rows){
  if(!SHA(r.query_digest)||seen.has(r.query_digest)||!scope.queryKeys.includes(r.query_key)||keys.has(r.query_key)||
    r.manifest_sha256!==PILOT_MANIFEST||r.run_day_index!==scope.runDayIndex||r.horizon!==scope.horizon||
    !SLOTS.includes(r.slot_id)||r.query_key!==`p6.d${scope.runDayIndex}.${r.slot_id}.${scope.horizon}.s1.p1.${isDistinctR3Wave(scope.originalWave)?"r3":"r1"}`||
    iso(r.planned_dispatch_utc)!==scope.plannedDispatchUtc||ms(r.hard_latest_dispatch_utc)<=ms(r.planned_dispatch_utc)||
    ms(r.hard_latest_dispatch_utc)>=ms(r.prediction_cutoff_utc)||r.api_units_per_attempt!==2||r.max_physical_attempts!==1||
    !["PREPARED","ACTIVE","STOPPED"].includes(r.state)||typeof r.github_run_id!=="string"||
    ["existing_attempt_sha256","existing_prearm_sha256","existing_original_population_query_id"].some(k=>!Object.hasOwn(r,k)))hold("ORIGINAL_FIRST_WINDOW_QUERY_DRIFT");
  seen.add(r.query_digest);keys.add(r.query_key);
  if(r.state==="PREPARED"&&r.github_run_id==="00000"&&r.existing_attempt_sha256===null&&r.existing_prearm_sha256===null&&r.existing_original_population_query_id===null)unused++;
 }
 const status=unused!==4?"EXISTING_OR_STOPPED_FIRST_WINDOW_NO_REPLAY":now<ms(scope.prearmOpensUtc)?"WAIT_ORIGINAL_PREARM_WINDOW":
  now>ms(scope.prearmClosesUtc)?"MISSED_ORIGINAL_PREARM_WINDOW_NO_BACKFILL":"READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED";
 const readOnlyReady=assessmentOnly(scope.runDayIndex)&&status==="READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED";
 return {status:readOnlyReady?"READONLY_FIRST_WINDOW_READY_FOR_SEPARATE_REVIEW":status,observedAtUtc:iso(observedAtUtc),preparedCount,drawCount,unusedQueries:unused,
  nextEligibleAtUtc:status==="WAIT_ORIGINAL_PREARM_WINDOW"?scope.prearmOpensUtc:null,eligibleForDispatch:!readOnlyReady&&status==="READY_FIRST_WINDOW_CHILD_ADMISSION_REQUIRED"};
}

/** Routing hints from exact retained planning bytes, not signer authority.
 * No signature or paid GO is claimed here. Each existing protected child
 * independently rereads and authenticates these exact immutable selectors. */
export function makeProspectivePilotChildInputs(scope,queries,indexRow,registryRows,observedAtUtc){
 checkScope(scope);if(assessmentOnly(scope.runDayIndex))hold("ASSESSMENT_ONLY_NO_ROUTING");const now=ms(observedAtUtc);
 if(!indexRow||indexRow.run_day_index!==scope.runDayIndex||indexRow.manifest_sha256!==PILOT_MANIFEST||
   !ID(indexRow.revision)||indexRow.revision>1024||ms(indexRow.retention_not_after_utc)<=now||ms(indexRow.committed_at_utc)>now||
   !Buffer.isBuffer(indexRow.review_wire_bytes)||indexRow.review_wire_bytes.length>4096)hold("CURRENT_RETAINED_INDEX");
 const index=jsonBytes(indexRow.payload_bytes,1048576,indexRow.content_sha256);
 let wire;try{wire=JSON.parse(indexRow.review_wire_bytes.toString("utf8"));}catch{hold("INDEX_REVIEW_METADATA");}
 if(!wire?.review||wire.review.indexSha256!==indexRow.content_sha256||ms(wire.review.reviewedAtUtc)>now||
   ms(wire.review.validUntilUtc)<=now||ms(wire.review.retentionNotAfterUtc)<=now)hold("LIVE_INDEX_REVIEW_METADATA");
 validateP6DayEpochIndexBytes(indexRow.payload_bytes,wire.review);
 if(index.revision!==indexRow.revision||index.manifestSha256!==PILOT_MANIFEST||index.runDayIndex!==scope.runDayIndex||
   scope.runDayIndex===8&&index.calendarSha256!==PILOT_CALENDAR||
   !Array.isArray(registryRows)||registryRows.length<1||registryRows.length>4||queries.length!==4)hold("INDEX_OR_REGISTRY_SCOPE");
 const regs=new Map();
 for(const r of registryRows){
  const e=index.entries.find(x=>x.filePath===r.logical_path);
  if(!e||e.lane!=="SOURCE"||r.kind!=="SOURCE_DAY_REGISTRY"||r.run_day_index!==scope.runDayIndex||r.manifest_sha256!==PILOT_MANIFEST||
    r.shard_index!==e.shardIndex||r.content_sha256!==e.fileSha256||ms(r.retention_not_after_utc)<=now||
    ms(r.committed_at_utc)>now||ms(e.notBeforeUtc)>now||ms(e.hardLatestUtc)<=now||regs.has(r.logical_path))hold("SOURCE_REGISTRY_ROW");
  const registry=jsonBytes(r.payload_bytes,100000,e.fileSha256);
  if(registry.schema!=="v39.phase5.signed-per-day-source-batch-readonly.v1"||registry.runDayIndex!==scope.runDayIndex||
    registry.manifestSha256!==PILOT_MANIFEST||!Array.isArray(registry.entries)||registry.entries.length<1||registry.entries.length>scope.preparedTemplateCount)hold("SOURCE_REGISTRY_BYTES");
  regs.set(r.logical_path,{e,registry});
 }
 const inputs=[];
 for(const q of [...queries].sort((a,b)=>a.query_digest.localeCompare(b.query_digest))){
  const matches=[];
  for(const {e,registry} of regs.values())for(const entry of registry.entries)
   if(entry.expectedQueryDigestSha256===q.query_digest)matches.push({e,entry});
  if(matches.length!==1)hold("QUERY_NOT_UNIQUE_IN_CURRENT_SIGNED_REGISTRY");
  const {e,entry}=matches[0];
  if(!SHA(entry.expectedPacketSha256)||typeof entry.filePath!=="string"||
    !/^data-collection\/phase5\/frozen\/sourceq_[A-Za-z0-9_.-]{8,110}\.json$/.test(entry.filePath)||
    ms(e.notBeforeUtc)>now||ms(e.hardLatestUtc)<=now||e.sourceRegistryFilePath!==null||e.sourceRegistrySha256!==null)hold("SOURCE_ROUTE_NOT_DUE");
  // Exact existing phase6SignedThirtyOneDayShardHandoff_v39 domain/encoding.
  const route=digest(JSON.stringify(["phase6-reviewed-shard-handoff-v39","SOURCE",scope.runDayIndex,e.shardIndex,e.filePath,e.fileSha256,null,null,e.notBeforeUtc,e.hardLatestUtc]));
  inputs.push(Object.freeze({signed_registry_file:"PRIVATE_STORED",frozen_release_file:"PRIVATE_STORED",query_digest:q.query_digest,
   run_day_index:String(scope.runDayIndex),confirm:"ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET",private_transport:"stored",
   private_confirm:"ONE_PRIVATE_SOURCE_ORIGINAL_P5_CHILD_SAME_JOB_ONE_GET",routing_intent_sha256:route,
   day_index_revision:String(indexRow.revision),day_index_sha256:indexRow.content_sha256}));
 }
 if(new Set(inputs.map(x=>x.query_digest)).size!==4)hold("DUPLICATE_CHILD");
 return Object.freeze(inputs);
}

export const PILOT_PRESERVATION_SQL=`
 WITH chosen AS MATERIALIZED (
  SELECT q.*,b.population_query_id,b.response_hash,b.rights_review_sha256 bound_rights,b.bound_at_utc,b.source_expires_at_utc,b.normalized_members_count,
   a.reservation_sha256,a.charged_reserved_units,r.raw_expired_at_utc,r.raw_payload IS NOT NULL raw_present,
   least(r.raw_persisted_at_utc+interval '24 hours',b.source_expires_at_utc) access_deadline,
   CASE WHEN r.raw_payload IS NOT NULL AND r.raw_expired_at_utc IS NULL
    AND least(r.raw_persisted_at_utc+interval '24 hours',b.source_expires_at_utc)>clock_timestamp()
    THEN r.raw_payload#>>'{fidsRequestContract,phase5ConditionalService,protocolSha256}' END conditional_protocol
  FROM clean.phase5_fids_allowed_query_v39 q
  LEFT JOIN clean.phase5_fids_physical_attempt_v39 a USING(manifest_sha256,query_digest)
  LEFT JOIN clean.phase5_fids_original_binding_v39 b ON b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest AND b.reservation_sha256=a.reservation_sha256
  LEFT JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash
  WHERE q.manifest_sha256=$1 AND q.run_day_index=$4::integer AND q.horizon=$2 AND q.planned_dispatch_utc=$3::timestamptz
 ), task_uncertainty AS (
  SELECT q.query_digest,count(DISTINCT t.task_id) FILTER(WHERE t.state IN ('CLAIMED','WRITE_STARTED_UNKNOWN','QUARANTINED'))::int uncertain_rows
  FROM chosen q LEFT JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.horizon=q.horizon
   AND t.source_population_query_id=q.population_query_id::text AND t.source_response_sha256=q.response_hash GROUP BY q.query_digest
 ), joined AS (
  SELECT q.query_digest,q.query_key,q.reservation_sha256,q.charged_reserved_units,q.population_query_id,q.bound_at_utc,q.prediction_cutoff_utc query_cutoff,q.normalized_members_count,
   s.id snapshot_id,s.created_at<s.prediction_cutoff_utc cutoff_safe,
   (t.state='VERIFIED_ON_TIME' AND t.verified_snapshot_id=s.id AND t.verified_receipt_sha256 ~ '^[a-f0-9]{64}$' AND t.packet_sha256 ~ '^[a-f0-9]{64}$'
    AND t.selected_native_t_utc=s.selected_t_milestone_utc AND t.prediction_cutoff_utc=s.prediction_cutoff_utc
    AND t.reviewed_source_rights_sha256=q.bound_rights AND t.source_expires_at_utc=q.source_expires_at_utc
    AND q.bound_at_utc<=s.created_at AND t.verified_at_utc>=s.created_at AND t.verified_at_utc<=transaction_timestamp()) verified_task,
   (s.flight_instance_id ~ '^leg:g5a:[a-f0-9]{64}$' AND q.conditional_protocol ~ '^[a-f0-9]{64}$') conditional_pre,
   (w.snapshot_id=s.id AND w.flight_instance_id=s.flight_instance_id AND w.source_query_digest=q.query_digest
    AND w.population_query_id=s.population_query_id AND w.fids_response_hash=q.response_hash AND w.rights_review_sha256=q.bound_rights
    AND w.frame_hash=s.frame_hash AND w.config_hash=s.config_hash
    AND w.selected_t_native_utc=s.selected_t_milestone_utc AND w.t24_cutoff_utc=s.prediction_cutoff_utc
    AND w.post_pre_commit_db_observed_at_utc>=s.created_at AND w.post_pre_commit_db_observed_at_utc<s.prediction_cutoff_utc) t24_witness,
   (q.raw_present AND q.raw_expired_at_utc IS NULL AND q.access_deadline>transaction_timestamp()
    AND l.expires_at_utc>transaction_timestamp() AND l.expires_at_utc<=q.access_deadline
    AND f.horizon=s.horizon AND f.cohort_bucket=$4::integer-1 AND f.split='train'
    AND f.packet_sha256=encode(sha256(f.packet_bytes),'hex') AND octet_length(f.packet_bytes)>0
    AND f.research_expiry_utc=pol.research_expiry_utc AND f.research_expiry_utc>transaction_timestamp()
    AND l.expires_at_utc<=f.research_expiry_utc AND l.expires_at_utc<=pol.valid_until_utc
    AND pol.rights_sha256=q.bound_rights AND pol.valid_from_utc<=s.created_at AND pol.valid_until_utc>transaction_timestamp()) durable_fragment,
   least(q.access_deadline,l.expires_at_utc,f.research_expiry_utc,pol.valid_until_utc) evidence_expires_at_utc
  FROM chosen q LEFT JOIN clean.flight_snapshots s ON s.population_query_id=q.population_query_id::text AND s.fids_response_hash=q.response_hash
   AND s.horizon=q.horizon AND s.prediction_state='PRE_DEPARTURE'
  LEFT JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.horizon=q.horizon
   AND t.source_population_query_id=q.population_query_id::text AND t.source_response_sha256=q.response_hash
   AND (s.id IS NULL OR t.flight_instance_id=s.flight_instance_id)
  LEFT JOIN clean.phase5_t24_postcommit_witness_v39 w ON w.snapshot_id=s.id
  LEFT JOIN phase7_private.pre_source_link_v39 l ON l.snapshot_id=s.id
  LEFT JOIN phase7_private.pre_fragment_v39 f ON f.row_id=l.row_id
  LEFT JOIN phase7_private.pre_preservation_policy_v39 pol ON pol.manifest_sha256=q.manifest_sha256 AND pol.contract_sha256=f.contract_sha256 AND pol.profile_sha256=f.profile_sha256
 ) SELECT query_digest,query_key,bool_or(reservation_sha256 IS NOT NULL) reserved,
  coalesce(max(charged_reserved_units),0)::int reserved_units,bool_or(population_query_id IS NOT NULL) bound,
  bool_or(population_query_id IS NOT NULL AND bound_at_utc<=query_cutoff) timely_bound,
  max(normalized_members_count)::int bound_member_observations,
  count(DISTINCT snapshot_id)::int pre_rows,count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe)::int cutoff_safe_pre_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task)::int verified_pre_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment)::int durable_packet_b_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment AND conditional_pre)::int conditional_packet_b_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment AND conditional_pre AND t24_witness)::int witnessed_conditional_packet_b_rows,
  count(DISTINCT snapshot_id) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment AND t24_witness)::int witnessed_packet_b_rows,
  coalesce(max(u.uncertain_rows),0)::int uncertain_rows,
  min(evidence_expires_at_utc) FILTER(WHERE cutoff_safe AND verified_task AND durable_fragment) evidence_expires_at_utc
 FROM joined LEFT JOIN task_uncertainty u USING(query_digest) GROUP BY query_digest,query_key ORDER BY query_key`;

export function projectProspectivePilotPreservation(scope,rows,observedAtUtc){
 return projectPilotPreservation(scope,rows,observedAtUtc,false);
}
function projectPilotPreservation(scope,rows,observedAtUtc,restricted){
 checkScope(scope);const observed=ms(observedAtUtc);
 const fields=["pre_rows","cutoff_safe_pre_rows","verified_pre_rows","durable_packet_b_rows","conditional_packet_b_rows","witnessed_conditional_packet_b_rows"];
 if(!Array.isArray(rows)||rows.length!==4)hold("READBACK_DENOMINATOR");
 const seen=new Set(),keys=new Set(),expiries=[],perQuery=[],totals=Object.fromEntries([...fields,"witnessed_packet_b_rows","bound_member_observations","uncertain_rows","reservations","reserved_units","bindings","timely_bindings"].map(k=>[k,0]));
 for(const r of rows){
  if((!restricted&&(!SHA(r.query_digest)||seen.has(r.query_digest)))||!scope.queryKeys.includes(r.query_key)||keys.has(r.query_key)||
   ![r.reserved,r.bound,r.timely_bound].every(x=>typeof x==="boolean")||r.bound&&!r.reserved||r.timely_bound&&!r.bound||
   ![0,2].includes(r.reserved_units)||r.reserved_units!==Number(r.reserved)*2||!COUNT(r.uncertain_rows)||
   fields.some((k,i)=>!COUNT(r[k])||i>0&&r[k]>r[fields[i-1]])||!r.bound&&r.pre_rows!==0||
   !COUNT(r.witnessed_packet_b_rows)||r.witnessed_packet_b_rows>r.durable_packet_b_rows||r.witnessed_conditional_packet_b_rows>r.witnessed_packet_b_rows||
   (r.bound?(!COUNT(r.bound_member_observations)||r.pre_rows>r.bound_member_observations):r.bound_member_observations!==null))hold("READBACK_COUNTS_OR_IDENTITY");
  if(r.durable_packet_b_rows>0){if(ms(r.evidence_expires_at_utc)<=observed)hold("READBACK_EVIDENCE_EXPIRED");expiries.push(ms(r.evidence_expires_at_utc));}
  if(!restricted)seen.add(r.query_digest);keys.add(r.query_key);for(const k of [...fields,"witnessed_packet_b_rows","uncertain_rows"])totals[k]+=r[k];
  totals.bound_member_observations+=r.bound_member_observations??0;
  totals.reservations+=Number(r.reserved);totals.reserved_units+=r.reserved_units;totals.bindings+=Number(r.bound);totals.timely_bindings+=Number(r.timely_bound);
  perQuery.push({queryKey:r.query_key,reserved:r.reserved,bound:r.bound,timelyBound:r.timely_bound,reservedUnits:r.reserved_units,
   bound_member_observations:r.bound_member_observations,...Object.fromEntries([...fields,"witnessed_packet_b_rows","uncertain_rows"].map(k=>[k,r[k]]))});
 }
 if(observed<ms(scope.plannedDispatchUtc)&&totals.reservations>0)hold("READBACK_BEFORE_ORIGINAL_SOURCE");
 const positive=scope.horizon==="T-24h"?totals.witnessed_conditional_packet_b_rows:totals.conditional_packet_b_rows;
 return {status:positive>0&&totals.uncertain_rows===0?"ACTUAL_CONDITIONAL_PRE_PACKET_B_OWNER_READBACK_CORROBORATED":"ACTUAL_FIRST_WINDOW_SCIENTIFIC_EVIDENCE_STILL_OPEN",
  observedAtUtc:iso(observedAtUtc),runDayIndex:scope.runDayIndex,horizon:scope.horizon,...totals,
  source_opportunities:4,unbound_query_count:4-totals.bindings,all_selected_queries_have_original_member_counts:totals.bindings===4,
  member_counts_are_distinct_flights:false,eligible_member_denominator_certified:false,perQuery,
  minimumEvidenceExpiryUtc:expiries.length?new Date(Math.min(...expiries)).toISOString():null,independentOwnerReadback:!restricted,
  existingVerifiedTaskReceiptRequired:true,packetBytesHashVerifiedInDatabase:true,sourceContentsRetrieved:false,
  actualPostEvidence:false,physicalOutcomeCertified:false,trainingEligibilityCertified:false,scientificFamilyClosureGranted:false,
  providerCalls:0,databaseWrites:0};
}

/** Shared count validation without synthesizing private identifiers.
 * The exact restricted projection establishes digest uniqueness in SQL. */
export function projectHostedDay8T24Preservation(v,observedAtUtc){
 if(!v||Object.keys(v).sort().join("|")!=="calendarSha256|manifestSha256|originalQueryIdentityDistinct|rows|schema|unresolvedDatabaseStops"||
  v.schema!=="v39.phase5b.day8-t24-preservation-aggregate.v1"||v.manifestSha256!==PILOT_MANIFEST||v.calendarSha256!==PILOT_CALENDAR||
  v.originalQueryIdentityDistinct!==true||!COUNT(v.unresolvedDatabaseStops)||!Array.isArray(v.rows)||v.rows.length!==4)hold("HOSTED_AGGREGATE_SCOPE");
 const fields="attempt_run_id|bound|bound_member_observations|conditional_packet_b_rows|cutoff_safe_pre_rows|durable_packet_b_rows|evidence_expires_at_utc|pre_rows|query_key|reserved|reserved_units|timely_bound|uncertain_rows|verified_pre_rows|witnessed_conditional_packet_b_rows|witnessed_packet_b_rows";
 const reservedRunIds=[];
 const rows=v.rows.map(r=>{
  if(!r||Object.keys(r).sort().join("|")!==fields)hold("HOSTED_AGGREGATE_SHAPE");
  if(r.reserved){
   if(typeof r.attempt_run_id!=="string"||!/^[1-9][0-9]{0,14}$/.test(r.attempt_run_id)||!ID(Number(r.attempt_run_id))||
    reservedRunIds.some(x=>x.runId===Number(r.attempt_run_id)))hold("HOSTED_AGGREGATE_ATTEMPT_RUN_ID");
   reservedRunIds.push({queryKey:r.query_key,runId:Number(r.attempt_run_id)});
  }else if(r.attempt_run_id!==null)hold("HOSTED_AGGREGATE_ATTEMPT_RUN_ID");
  const expiry=r.evidence_expires_at_utc;
  if(expiry!==null&&(typeof expiry!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(expiry)||!Number.isFinite(Date.parse(expiry))))hold("HOSTED_AGGREGATE_EXPIRY");
  if((r.durable_packet_b_rows>0)!==(expiry!==null))hold("HOSTED_AGGREGATE_EXPIRY");
  return {...r,evidence_expires_at_utc:expiry===null?null:new Date(expiry)};
 });
 const out=projectPilotPreservation(readProspectivePilotScope("T-24h",undefined,8),rows,observedAtUtc,true);
 const complete=ms(observedAtUtc)>=Date.parse("2026-12-02T06:00:00.000Z");
 return {...out,status:v.unresolvedDatabaseStops!==0?"HOLD_HOSTED_T24_UNRESOLVED_STOP":!complete?"HOSTED_T24_ORIGINAL_CUTOFFS_NOT_COMPLETE_NO_GO":
  out.witnessed_packet_b_rows>0&&out.uncertain_rows===0?"HOSTED_T24_WITNESSED_PACKET_B_AGGREGATE_OBSERVED_NO_GO":"HOSTED_T24_WITNESS_ABSENT_OR_UNCERTAIN_NO_GO",
  originalReservedRunIds:reservedRunIds,unresolvedDatabaseStops:v.unresolvedDatabaseStops,completeOriginalCutoffsObserved:complete,independentRestrictedReadback:false,
  independentOwnerReadback:false,paidAdmissionGranted:false,phase6PaidGo:false};
}

/** Existing Replit owner connection, read-only transaction. No new credential. */
export async function readProspectivePilotOwner(client,scope,{routing=false,readback=false,priorWaves=[]}={}){
 checkScope(scope);if(assessmentOnly(scope.runDayIndex)&&routing)hold("ASSESSMENT_ONLY_NO_ROUTING");let attempted=false;
 const rollback=async()=>{attempted=false;try{await client.query("ROLLBACK");}catch{hold("ROLLBACK_ACK_UNKNOWN");}};
 try{
  attempted=true;await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await client.query("SET LOCAL statement_timeout='25000ms'");await client.query("SET LOCAL lock_timeout='2000ms'");
  const who=(await client.query("SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int version,current_setting('transaction_read_only') ro,pg_is_in_recovery() replica,clock_timestamp() at")).rows[0];
  if(who?.db!=="neondb"||who.actor!=="neondb_owner"||who.login!=="neondb_owner"||who.ro!=="on"||who.replica!==false||!Number.isSafeInteger(who.version)||who.version<160000||who.version>=170000)hold("OWNER_READONLY_CONTEXT");
  const at=iso(who.at),auth=(await client.query("SELECT manifest_sha256,calendar_hash FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL")).rows;
  if(auth.length!==1||auth[0].manifest_sha256!==PILOT_MANIFEST||!SHA(auth[0].calendar_hash)||
   (scope.runDayIndex===8||assessmentOnly(scope.runDayIndex))&&auth[0].calendar_hash!==PILOT_CALENDAR)hold("ACTUAL_STUDY_AUTHORIZATION");
  if((await client.query("SELECT count(*)::int n FROM clean.adb_incident_stop WHERE NOT resolved")).rows[0]?.n!==0)hold("UNRESOLVED_STOP");
  const day=(await client.query("SELECT c.scheduled_start_utc,c.calendar_hash,(SELECT count(*)::int FROM clean.adb_sampling_draw d WHERE d.run_day_index=c.run_day_index) draw_count,(SELECT count(*)::int FROM clean.phase5_fids_allowed_query_v39 q WHERE q.manifest_sha256=$1 AND q.run_day_index=c.run_day_index) prepared_count FROM clean.adb_phase6_calendar_day c WHERE run_day_index=$2",[PILOT_MANIFEST,scope.runDayIndex])).rows;
  if(day.length!==1||day[0].calendar_hash!==auth[0].calendar_hash||iso(day[0].scheduled_start_utc)!==scope.serviceStartUtc)hold("ACTUAL_CALENDAR_DRIFT");
  const rows=(await client.query("SELECT q.query_digest,q.manifest_sha256,q.run_day_index,q.query_key,q.slot_id,q.horizon,q.state,q.github_run_id,q.planned_dispatch_utc,q.hard_latest_dispatch_utc,q.prediction_cutoff_utc,q.api_units_per_attempt,q.max_physical_attempts,a.reservation_sha256 existing_attempt_sha256,g.prearm_sha256 existing_prearm_sha256,b.population_query_id::text existing_original_population_query_id FROM clean.phase5_fids_allowed_query_v39 q LEFT JOIN clean.phase5_fids_physical_attempt_v39 a USING(manifest_sha256,query_digest) LEFT JOIN clean.phase5_fids_github_prearm_v39 g USING(manifest_sha256,query_digest) LEFT JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest) WHERE q.manifest_sha256=$1 AND q.run_day_index=$4::integer AND q.horizon=$2 AND q.planned_dispatch_utc=$3::timestamptz ORDER BY q.query_key LIMIT 5",[PILOT_MANIFEST,scope.horizon,scope.plannedDispatchUtc,scope.runDayIndex])).rows;
  let out=projectProspectivePilotReadiness(scope,rows,at,day[0].draw_count,day[0].prepared_count),inputs;
  if(readback){
   if(rows.length!==4)hold("READBACK_REQUIRES_PREPARED_WINDOW");
   out=projectProspectivePilotPreservation(scope,(await client.query(PILOT_PRESERVATION_SQL,[PILOT_MANIFEST,scope.horizon,scope.plannedDispatchUtc,scope.runDayIndex])).rows,at);
  }
  if(routing&&out.eligibleForDispatch){
   const idx=(await client.query("SELECT run_day_index,revision,manifest_sha256,content_sha256,retention_not_after_utc,committed_at_utc,CASE WHEN retention_not_after_utc>clock_timestamp() THEN payload_bytes END payload_bytes,CASE WHEN retention_not_after_utc>clock_timestamp() THEN review_wire_bytes END review_wire_bytes FROM phase6_private.signed_run_day_index_revision_v39 WHERE run_day_index=$1 ORDER BY revision DESC LIMIT 1",[scope.runDayIndex])).rows;
   if(idx.length!==1)hold("DAY_INDEX_UNPUBLISHED");
   if(isDistinctR3Wave(scope.originalWave)){
    const groups=validateDistinctR3PriorWaves(scope,priorWaves),priorDigests=groups.flatMap(g=>g.operations.map(o=>o.queryDigest));
    const old=(await client.query("SELECT (SELECT count(*)::int FROM phase6_private.day8_operation_policy_v39 WHERE singleton AND reviewed_main_sha=$2 AND release_authority_sha256=$3 AND independent_review_sha256=$3 AND encode(sha256(convert_to(release_authority_receipt,'UTF8')),'hex')=$3) policy,(SELECT count(*)::int FROM phase6_private.day8_operation_custody_v39) custody,(SELECT count(*)::int FROM phase6_private.day8_post_settlement_v39) settlement,(SELECT count(*)::int FROM clean.phase5_fids_physical_attempt_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index=8 OR q.query_digest IS NULL) AND NOT (a.query_digest=ANY($4::text[]))) attempts,(SELECT count(*)::int FROM clean.phase5_fids_github_prearm_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index=8 OR q.query_digest IS NULL) AND NOT (a.query_digest=ANY($4::text[]))) prearms,(SELECT count(*)::int FROM clean.phase5_fids_original_binding_v39 a LEFT JOIN clean.phase5_fids_allowed_query_v39 q USING(manifest_sha256,query_digest) WHERE a.manifest_sha256=$1 AND (q.run_day_index=8 OR q.query_digest IS NULL) AND NOT (a.query_digest=ANY($4::text[]))) originals,(SELECT count(*)::int FROM clean.phase5_other_rest_physical_reservation_v39 WHERE manifest_sha256=$1) reservations",[PILOT_MANIFEST,DAY8_R3_OLD_MAIN,DAY8_R3_OLD_REVIEW,priorDigests])).rows[0];
    if(!old||old.policy!==1||["custody","settlement","attempts","prearms","originals","reservations"].some(k=>old[k]!==0))hold("DISTINCT_TEST_ORIGINAL_UNUSED_SCOPE");
    for(const g of groups){
     const previous=(await client.query("SELECT q.query_digest,q.query_key,q.github_run_id,g.github_run_id AS prearm_run_id,a.github_run_id AS attempt_run_id,b.population_query_id IS NOT NULL AS bound FROM clean.phase5_fids_allowed_query_v39 q LEFT JOIN clean.phase5_fids_github_prearm_v39 g USING(manifest_sha256,query_digest) LEFT JOIN clean.phase5_fids_physical_attempt_v39 a USING(manifest_sha256,query_digest) LEFT JOIN clean.phase5_fids_original_binding_v39 b USING(manifest_sha256,query_digest) WHERE q.manifest_sha256=$1 AND q.run_day_index=8 AND q.horizon=$2 AND q.planned_dispatch_utc=$3::timestamptz ORDER BY q.query_key LIMIT 5",[PILOT_MANIFEST,g.scope.horizon,g.scope.plannedDispatchUtc])).rows;
     const evidence=(await client.query(PILOT_PRESERVATION_SQL,[PILOT_MANIFEST,g.scope.horizon,g.scope.plannedDispatchUtc,8])).rows;
     requireDistinctR3PriorEvidence(g,previous,evidence,at);
    }
   }
   const parsed=jsonBytes(idx[0].payload_bytes,1048576,idx[0].content_sha256),paths=parsed.entries?.filter(e=>
    e.lane==="SOURCE"&&ms(e.notBeforeUtc)<=ms(at)&&ms(at)<ms(e.hardLatestUtc)).map(e=>e.filePath);
   if(!Array.isArray(paths)||paths.length<1||paths.length>4||new Set(paths).size!==paths.length)hold("SOURCE_REGISTRY_BOUND");
   const regs=(await client.query("SELECT logical_path,run_day_index,shard_index,kind,manifest_sha256,content_sha256,retention_not_after_utc,committed_at_utc,CASE WHEN retention_not_after_utc>clock_timestamp() THEN payload_bytes END payload_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=ANY($1::text[]) ORDER BY logical_path",[paths])).rows;
   inputs=makeProspectivePilotChildInputs(scope,rows,idx[0],regs,at);
  }
  const finished=iso((await client.query("SELECT clock_timestamp() at")).rows[0]?.at);
  if(ms(finished)<ms(at)||ms(finished)-ms(at)>60000)hold("READBACK_CLOCK_STALE");
  if(out.minimumEvidenceExpiryUtc!==undefined&&out.minimumEvidenceExpiryUtc!==null&&ms(out.minimumEvidenceExpiryUtc)<=ms(finished))hold("EVIDENCE_EXPIRED_BEFORE_READBACK_COMPLETED");
  if(inputs&&(ms(finished)>ms(scope.prearmClosesUtc)))hold("PREARM_CLOSED_BEFORE_READBACK_COMPLETED");
  await rollback();
  return hidden({...out,observedAtUtc:finished,providerCalls:0,databaseWrites:0},"privateChildInputs",inputs);
 }finally{if(attempted)await rollback();}
}

/** GH is a separate capability: never inherit Replit DB/provider credentials. */
export function prospectivePilotGithubEnv(env){
 const out={};
 for(const k of ["PATH","HOME","GH_TOKEN","GITHUB_TOKEN","GH_CONFIG_DIR","XDG_CONFIG_HOME","HTTPS_PROXY","HTTP_PROXY","NO_PROXY","SSL_CERT_FILE","LANG","LC_ALL","TMPDIR"])
  if(typeof env[k]==="string")out[k]=env[k];
 return {...out,GH_HOST:"github.com",ADB_AUTO_COLLECT:"0",V39_PHASE6_PROCESS_ARMED:"0",V39_PHASE6_OWNER_APPROVED:"0",GH_PROMPT_DISABLED:"1"};
}

function privateDirectory(dir){
 if(typeof dir!=="string"||!dir||resolve(dir)!==dir)hold("RECEIPT_DIRECTORY");
 if(!existsSync(dir))mkdirSync(dir,{mode:0o700});
 const s=lstatSync(dir);if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)!==0||s.uid!==process.getuid())hold("PRIVATE_RECEIPT_DIRECTORY");
}
/** Read an exact private receipt; only an authentic ENOENT is absence.
 * A dangling link, unreadable file, changed inode or incomplete bytes is HOLD.
 * Never use existsSync to interpret an uncertain intent as a fresh launch. */
function readPilotCustody(path,kind){
 let s;
 try{s=lstatSync(path);}catch(e){if(e?.code==="ENOENT")return null;hold(kind+"_FILE");}
 if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>8192||(s.mode&0o077)!==0||s.uid!==process.getuid())hold(kind+"_FILE");
 let fd,bytes;
 try{
  fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  const f=fstatSync(fd);
  if(!f.isFile()||f.dev!==s.dev||f.ino!==s.ino||f.uid!==s.uid||f.mode!==s.mode||f.size!==s.size)hold(kind+"_FILE");
  bytes=readFileSync(fd);
  const end=fstatSync(fd),p=lstatSync(path);
  if(bytes.length!==s.size||end.size!==s.size||end.mtimeMs!==s.mtimeMs||end.ctimeMs!==s.ctimeMs||p.dev!==s.dev||p.ino!==s.ino||p.isSymbolicLink())hold(kind+"_FILE");
 }catch{hold(kind+"_FILE");}finally{if(fd!==undefined)closeSync(fd);}
 try{const x=JSON.parse(bytes.toString("utf8"));if(!x||typeof x!=="object"||Array.isArray(x))hold(kind+"_JSON");return x;}catch{hold(kind+"_JSON");}
}
function durableWrite(path,value,kind){
 let fd;
 try{
  try{fd=openSync(path,"wx",0o600);writeFileSync(fd,JSON.stringify(value)+"\n");fsyncSync(fd);}finally{if(fd!==undefined)closeSync(fd);}
  const d=openSync(dirname(path),"r");try{fsyncSync(d);}finally{closeSync(d);}
  const observed=readPilotCustody(path,kind);
  if(JSON.stringify(observed)!==JSON.stringify(value))hold(kind+"_DURABLE_READBACK");
  return observed;
 }catch{hold(kind+"_DURABILITY_UNVERIFIED_NO_REPLAY");}
}
function storedIntent(path,scope,head){
 const x=readPilotCustody(path,"INTENT");if(x===null)return null;
 if(x?.schema!=="v39.phase5b.prospective-source-pilot-intent.v1"||x.reviewedMainSha!==head||x.scopeSha256!==digest(JSON.stringify(scope))||
  x.dispatchAttempted!==true||x.automaticRetry!==false||!Array.isArray(x.queryDigests)||x.queryDigests.length!==4||x.queryDigests.some(q=>!SHA(q))||new Set(x.queryDigests).size!==4)hold("INTENT_SCOPE");
 const created=ms(x.createdAtUtc);
 if(created<ms(scope.prearmOpensUtc)||created>ms(scope.prearmClosesUtc))hold("INTENT_ORIGINAL_WINDOW");
 return x;
}


/** Reuse prior owner journals and actual evidence; no new claim or replay. */
export function distinctR3PriorScopes(scope){
 checkScope(scope);
 return isDistinctR3Wave(scope.originalWave)?R3_WAVES[scope.originalWave].prior.map(w=>readProspectivePilotScope(R3_WAVES[w].horizon,undefined,8,w)):[];
}
export function validateDistinctR3PriorWaves(scope,groups){
 const expected=distinctR3PriorScopes(scope),digests=new Set(),runIds=new Set();
 if(!Array.isArray(groups)||groups.length!==expected.length)hold("DISTINCT_TEST_PRIOR_JOURNALS");
 for(const [i,g] of groups.entries()){
  if(JSON.stringify(g?.scope)!==JSON.stringify(expected[i])||!Array.isArray(g.operations)||g.operations.length!==4||
   !g.intent||!Array.isArray(g.intent.queryDigests)||g.intent.queryDigests.length!==4||
   g.intent.scopeSha256!==digest(JSON.stringify(g.scope))||g.intent.reviewedMainSha!==DAY8_R3_MAIN||
   g.intent.schema!=="v39.phase5b.prospective-source-pilot-intent.v1"||g.intent.dispatchAttempted!==true||g.intent.automaticRetry!==false||
   ms(g.intent.createdAtUtc)<ms(g.scope.prearmOpensUtc)||ms(g.intent.createdAtUtc)>ms(g.scope.prearmClosesUtc))hold("DISTINCT_TEST_PRIOR_JOURNALS");
  for(const o of g.operations){
   if(!SHA(o.queryDigest)||!g.intent.queryDigests.includes(o.queryDigest)||!ID(o.runId)||digests.has(o.queryDigest)||runIds.has(o.runId))hold("DISTINCT_TEST_PRIOR_JOURNALS");
   digests.add(o.queryDigest);runIds.add(o.runId);
  }
 }
 return groups;
}
export function readDistinctR3PriorJournals(scope,head,directory){
 const groups=distinctR3PriorScopes(scope).map(previous=>{
  const intent=storedIntent(join(directory,"day8-"+previous.horizon.replace(/[^A-Za-z0-9]/g,"")+"-r3-distinct-window.json"),previous,head);
  if(!intent)hold("DISTINCT_TEST_PRIOR_JOURNALS");
  const operations=intent.queryDigests.map(queryDigest=>{
   const ack=readPilotCustody(join(directory,"ack-"+queryDigest+".json"),"ACK");
   if(!ack||ack.schema!=="v39.phase5b.prospective-source-pilot-ack.v1"||ack.queryDigest!==queryDigest||ack.reviewedMainSha!==head||!ID(ack.runId))hold("DISTINCT_TEST_PRIOR_JOURNALS");
   return {queryDigest,runId:ack.runId};
  });
  return {scope:previous,intent,operations};
 });
 return validateDistinctR3PriorWaves(scope,groups);
}
export function requireDistinctR3PriorEvidence(group,rows,evidence,at){
 const scope=group.scope,operations=new Map(group.operations.map(o=>[o.queryDigest,String(o.runId)]));
 if(ms(at)<ms(scope.serviceWindowEndUtc)-(scope.horizon==="T-24h"?24:6)*3600000||
   !Array.isArray(rows)||rows.length!==4||new Set(rows.map(r=>r.query_key)).size!==4||new Set(rows.map(r=>r.query_digest)).size!==4||
   rows.some(r=>!scope.queryKeys.includes(r.query_key)||!operations.has(r.query_digest)||
    typeof r.bound!=="boolean"||(r.prearm_run_id===null?r.github_run_id!=="00000":r.prearm_run_id!==operations.get(r.query_digest)||r.github_run_id!==r.prearm_run_id)||
    r.attempt_run_id!==null&&r.attempt_run_id!==r.prearm_run_id||r.bound&&r.attempt_run_id===null))hold("DISTINCT_TEST_PRIOR_ORIGINAL_LEDGER");
 if(!Array.isArray(evidence)||evidence.length!==4||evidence.some(e=>!rows.some(r=>r.query_digest===e.query_digest&&r.query_key===e.query_key&&r.bound===e.bound&&(r.attempt_run_id!==null)===e.reserved)))hold("DISTINCT_TEST_PRIOR_ORIGINAL_LEDGER");
 const proof=projectProspectivePilotPreservation(scope,evidence,at);
 // Reserved but unbound is an honest missing provider observation. It must
 // not veto genuinely preserved peers; original run attribution remains.
 if(proof.status!=="ACTUAL_CONDITIONAL_PRE_PACKET_B_OWNER_READBACK_CORROBORATED"||proof.uncertain_rows!==0||proof.timely_bindings!==proof.bindings)hold("DISTINCT_TEST_PRIOR_PRESERVATION_REQUIRED");
 return proof;
}

/** Common one-use submission primitive for already independently admitted
 * original SOURCE waves. The caller still owns identity, signed review,
 * fresh budget/STOP/account, exclusive admission, and authenticated history.
 * The persistence ports must create-only and return independently read-back
 * exact receipts; runner-local memory is not hosted durable custody.
 * A lost intent or ACK readback cannot become a new dispatch or paid proof. */
export async function dispatchProspectivePilotWaveOnce({scope,head,inputs,prior,freshAt},{clock,guard,commitIntent,submit,commitAck}={}){
 checkScope(scope);
 const fields=["signed_registry_file","frozen_release_file","query_digest","run_day_index","confirm","private_transport",
  "private_confirm","routing_intent_sha256","day_index_revision","day_index_sha256"];
 if(assessmentOnly(scope.runDayIndex)||!CODE(head)||!Array.isArray(inputs)||inputs.length!==4||
  inputs.some(p=>!p||Object.keys(p).length!==fields.length||fields.some(k=>!Object.hasOwn(p,k))||
   p.signed_registry_file!=="PRIVATE_STORED"||p.frozen_release_file!=="PRIVATE_STORED"||
   p.run_day_index!==String(scope.runDayIndex)||p.confirm!=="ONE_SIGNED_SOURCE_CHILD_MAX_ONE_PAID_GET"||
   p.private_transport!=="stored"||p.private_confirm!=="ONE_PRIVATE_SOURCE_ORIGINAL_P5_CHILD_SAME_JOB_ONE_GET"||
   !SHA(p.query_digest)||!SHA(p.routing_intent_sha256)||!SHA(p.day_index_sha256)||
   !/^[1-9][0-9]{0,3}$/.test(p.day_index_revision??"")||Number(p.day_index_revision)>1024)||
  new Set(inputs.map(x=>x.query_digest)).size!==4||new Set(inputs.map(x=>x.day_index_revision+":"+x.day_index_sha256)).size!==1||
  !Array.isArray(prior)||prior.length>1000||prior.some(x=>!ID(x?.id)||typeof x.display_title!=="string"||typeof x.status!=="string")||
  new Set(prior.map(x=>x.id)).size!==prior.length||!Number.isSafeInteger(freshAt)||
  [clock,guard,commitIntent,submit,commitAck].some(x=>typeof x!=="function"))hold("EXACT_ORIGINAL_WAVE_SCOPE");
 const wave=Object.freeze(inputs.map(p=>Object.freeze({...p}))),priorIds=new Set(prior.map(r=>r.id));
 const digests=wave.map(x=>x.query_digest),titles=new Set(digests.map(d=>"P5 SOURCE "+d));
 if(prior.some(r=>titles.has(r.display_title)))hold("ALREADY_SUBMITTED_NO_REPLAY");
 if(prior.some(r=>r.status!=="completed"))hold("OTHER_ACTIVE_SOURCE_NO_CANCEL");
 const start=clock();
 if(!Number.isSafeInteger(start)||start<freshAt||start-freshAt>60000||start<ms(scope.prearmOpensUtc)||start>ms(scope.prearmClosesUtc))hold("FINAL_FRESH_SCOPE");
 const intent=Object.freeze({schema:"v39.phase5b.prospective-source-pilot-intent.v1",reviewedMainSha:head,
  scopeSha256:digest(JSON.stringify(scope)),createdAtUtc:new Date(start).toISOString(),queryDigests:Object.freeze(digests),
  dispatchAttempted:true,automaticRetry:false});
 if(JSON.stringify(await commitIntent(intent))!==JSON.stringify(intent))hold("INTENT_DURABLE_READBACK_NO_REPLAY");
 const acknowledged=[];let dispatches=0;
 const unknown=()=>({status:"DISPATCH_ACK_UNKNOWN_NO_REPLAY",workflowDispatches:dispatches,acknowledgedRunIds:[...acknowledged]});
 for(const input of wave){
  const began=clock();await guard();
  const at=clock();
  if(!Number.isSafeInteger(began)||!Number.isSafeInteger(at)||at<began||at-freshAt>60000||at-began>60000||at>ms(scope.prearmClosesUtc))hold("DISPATCH_FRESHNESS_INTENT_PRESERVED");
  let ack;dispatches++;
  try{ack=await submit(input);}catch{return unknown();}
  const id=ack?.workflow_run_id;
  if(!ID(id)||priorIds.has(id)||acknowledged.includes(id)||
   ack.run_url!=="https://api.github.com/"+ROOT+"/actions/runs/"+id||
   ack.html_url!=="https://github.com/"+PILOT_REPO+"/actions/runs/"+id)return unknown();
  const receipt=Object.freeze({schema:"v39.phase5b.prospective-source-pilot-ack.v1",queryDigest:input.query_digest,runId:id,reviewedMainSha:head});
  // GitHub may have accepted the original request even if persistence failed.
  // Keep the existing intent, return only independently read-back ACKs and
  // let the parent reconcile known originals read-only. Never send the next.
  try{if(JSON.stringify(await commitAck(receipt))!==JSON.stringify(receipt))return unknown();}
  catch{return unknown();}
  acknowledged.push(id);
 }
 return {status:"FOUR_ORIGINAL_FIRST_WINDOW_CHILD_ACKS_NOT_COLLECTION_PROOF",workflowDispatches:dispatches,acknowledgedRunIds:acknowledged};
}

export async function runProspectivePilotOwner({mode,head,horizon,receiptDirectory,runDayIndex=5,wave},{gh,readOwner,authorizeWave,now=Date.now}={}){
 if(!MODES.includes(mode)||!CODE(head)||typeof gh!=="function"||typeof readOwner!=="function")hold("OWNER_COMMAND_SCOPE");
 if(assessmentOnly(runDayIndex))hold("ASSESSMENT_ONLY_NO_OWNER_PILOT");
 const scope=readProspectivePilotScope(horizon,undefined,runDayIndex,wave);privateDirectory(receiptDirectory);
 const distinct=isDistinctR3Wave(scope.originalWave);
 if(distinct&&(head!==DAY8_R3_MAIN||mode==="DISPATCH_FIRST_WINDOW_ONCE"&&typeof authorizeWave!=="function"))hold("DISTINCT_TEST_OWNER_AUTHORITY");
 const intentFile=join(receiptDirectory,"day"+scope.runDayIndex+"-"+horizon.replace(/[^A-Za-z0-9]/g,"")+(distinct?"-r3-distinct-window.json":"-first-window.json"));
 const previous=storedIntent(intentFile,scope,head);let last=-Infinity,requests=0;
 const priorWaves=distinct&&mode==="DISPATCH_FIRST_WINDOW_ONCE"&&!previous?readDistinctR3PriorJournals(scope,head,receiptDirectory):[];
 // A prior-intent observation must never fall through to fresh admission if
 // custody disappears between the parent's INSPECT and this invocation.
 if(mode==="RECONCILE_PRIOR_INTENT_READONLY"&&!previous)hold("PRIOR_INTENT_REQUIRED_NO_REPLAY");
 const clock=()=>{const t=now();if(!Number.isSafeInteger(t)||t<0||t<last)hold("OWNER_CLOCK");last=t;return t;};
 if(previous&&ms(previous.createdAtUtc)>clock())hold("FUTURE_INTENT");
 const get=async p=>{if(++requests>600)hold("GITHUB_READ_BOUND");return gh(["api","--method","GET",p]);};
 const verifyPriorRuns=async()=>{
  for(const group of priorWaves){
   let successful=0;
   for(const o of group.operations){
    const r=await get(ROOT+"/actions/runs/"+o.runId);
    if(r?.id!==o.runId||r.head_sha!==head||r.head_branch!=="main"||r.path!==".github/workflows/"+PILOT_WORKFLOW||
      r.event!=="workflow_dispatch"||r.run_attempt!==1||r.actor?.login!==OWNER||r.triggering_actor?.login!==OWNER||
      r.display_title!=="P5 SOURCE "+o.queryDigest||r.status!=="completed"||!["success","failure","timed_out","cancelled"].includes(r.conclusion)||
      !Number.isFinite(Date.parse(r.created_at))||Date.parse(r.created_at)<Math.floor(ms(group.intent.createdAtUtc)/1000)*1000||Date.parse(r.created_at)>clock())hold("DISTINCT_TEST_PRIOR_TERMINAL_RUNS");
    if(r.conclusion==="success")successful++;
   }
   if(successful===0)hold("DISTINCT_TEST_PRIOR_TERMINAL_RUNS");
  }
 };
 const variableCensus=async environment=>{
  const rows=[];let total;
  const base=ROOT+(environment?"/environments/phase6-protected-runtime":"/actions")+"/variables";
  for(let page=1;page<=34;page++){
   const r=await get(base+"?per_page=30&page="+page);
   if(!COUNT(r?.total_count)||r.total_count>1000||total!==undefined&&r.total_count!==total||!Array.isArray(r.variables)||
    r.variables.length!==Math.min(30,Math.max(0,r.total_count-rows.length)))hold("VARIABLE_PAGE");
   total=r.total_count;rows.push(...r.variables);if(rows.length===total)break;
  }
  if(rows.length!==total||rows.some(v=>typeof v?.name!=="string"||typeof v.value!=="string")||new Set(rows.map(v=>v.name)).size!==rows.length)hold("VARIABLE_SET");
  return new Map(rows.map(v=>[v.name,v.value]));
 };
 const verifyMainAndPause=async()=>{
  if((await get(ROOT+"/git/ref/heads/main"))?.object?.sha!==head)hold("MAIN_DRIFT");
  const a=await variableCensus(false),b=await variableCensus(true),expected={P6_PRIVATE_SOURCE_STORED_DISPATCH_ENABLED:"false",P6_PRIVATE_POST_PARENT_ENABLED:"false",P6_NONPAID_SOURCE_SCHEDULE_ENABLED:"false",P6_PHASE5B_RUNTIME_EXECUTABLE_SHA:head,P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA:head,P7_EXPIRY_APPROVED_MAIN_SHA:head};
  for(const [k,v] of Object.entries(expected))if(a.get(k)!==v||b.has(k)&&b.get(k)!==v)hold("PAUSE_OR_RUNTIME_PIN");
  for(const m of [a,b])for(const k of ["P5_AUTO_SOURCE_DISPATCH_ENABLED","P5_POST_AUTO_DISPATCH_ENABLED"])if(m.has(k)&&m.get(k)!=="false")hold("LEGACY_PAID_ROUTE_ENABLED");
  if(distinct){
   const old={P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED:"0",P6_PHASE5B_DAY8_HOSTED_PILOT_MAIN_SHA:DAY8_R3_OLD_MAIN,
    P6_PHASE5B_DAY8_HOSTED_PREPARE_MAIN_SHA:DAY8_R3_OLD_MAIN,P6_PHASE5B_DAY8_HOSTED_PILOT_REVIEW_SHA256:DAY8_R3_OLD_REVIEW,
    P6_PHASE5B_DAY8_SUCCESSOR_FENCED_OWNER_CLAIM:DAY8_R3_OLD_MAIN+":"+DAY8_R3_OLD_MAIN,
    P6_PHASE5B_DAY8_FENCED_OWNER_CLAIM:"c2b05b8c7aa0741f37d4de0eb80f8f1d06f20027:f2f2d42c553c3dc22e8bbd9d9fcd9b3da03bca86"};
   for(const [k,v] of Object.entries(old))if(a.get(k)!==v||b.has(k))hold("DISTINCT_TEST_RETIRED_HOSTED_PIN");
   if(a.get("P6_PRIVATE_SOURCE_PARENT_RO_ENABLED")!=="false"||b.has("P6_PRIVATE_SOURCE_PARENT_RO_ENABLED")&&b.get("P6_PRIVATE_SOURCE_PARENT_RO_ENABLED")!=="false"||
    [a,b].some(x=>x.has("P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM")))hold("DISTINCT_TEST_HOSTED_OR_SHARED_ROUTE_ACTIVE");
  }
  if(mode!=="READBACK"&&!previous){
   for(const [k,v] of Object.entries(PILOT_PRE_REQUIRED_FLAGS))if(a.get(k)!==v||b.has(k)&&b.get(k)!==v)hold("EXISTING_PRE_PRESERVATION_SCHEDULE_REQUIRED");
   for(const m of [a,b])if(m.has("P5_T24_AUTO_DISPATCH_ENABLED")&&m.get("P5_T24_AUTO_DISPATCH_ENABLED")!=="false")hold("LEGACY_T24_ROUTE_ENABLED");
  }
 };
 const history=async()=>{
  const rows=[];let total;
  const earliest=new Date(ms(scope.plannedDispatchUtc)-24*3600000).toISOString();
  for(let page=1;page<=10;page++){
   const r=await get(ROOT+"/actions/workflows/"+PILOT_WORKFLOW+"/runs?branch=main&event=workflow_dispatch&created="+encodeURIComponent(">="+earliest)+"&per_page=100&page="+page);
   if(!COUNT(r?.total_count)||r.total_count>1000||total!==undefined&&total!==r.total_count||!Array.isArray(r.workflow_runs)||r.workflow_runs.length!==Math.min(100,Math.max(0,r.total_count-rows.length)))hold("HISTORY_PAGE");
   total=r.total_count;rows.push(...r.workflow_runs);if(rows.length===total)break;
  }
  if(rows.length!==total||rows.some(r=>!ID(r?.id)||typeof r.display_title!=="string"||typeof r.status!=="string")||new Set(rows.map(r=>r.id)).size!==rows.length)hold("HISTORY_SET");
  return rows;
 };
 const base={schema:"v39.phase5b.prospective-source-pilot-owner.v1",reviewedMainSha:head,scope,
  providerCallsByOwner:0,databaseWritesByOwner:0,variableWrites:0,githubSecretReads:0,childPaidAdmissionStillRequired:true,
  paidGetsCertified:false,scientificFamilyClosureGranted:false};
 if((await get("user"))?.login!==OWNER)hold("OWNER_LOGIN");
 await verifyMainAndPause();
 if(mode==="READBACK")return {...base,workflowDispatches:0,readback:await readOwner(scope,{readback:true}),status:"READONLY_ACTUAL_FIRST_WINDOW_EVIDENCE"};
 await verifyPriorRuns();
 const first=await readOwner(scope,{routing:mode==="DISPATCH_FIRST_WINDOW_ONCE"&&!previous,...(distinct?{priorWaves}:{})});
 const readiness=previous?{...first,eligibleForDispatch:false,status:"PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"}:first;
 if(mode==="INSPECT")return {...base,workflowDispatches:0,priorIntentPresent:Boolean(previous),readiness,status:"READONLY_ORIGINAL_PROSPECTIVE_WINDOW"};
 if(previous){
  const runs=await history(),hits=runs.filter(r=>previous.queryDigests.some(d=>r.display_title==="P5 SOURCE "+d));
  // Preserve individually attributable originals even when the four-child
  // admission is incomplete. A duplicated title is ambiguous for that query.
  // No unmatched query is inferred unattempted, and none can be replayed.
  const verified=hits.filter(r=>{
   const at=Date.parse(r.created_at);
   return hits.filter(x=>x.display_title===r.display_title).length===1&&r.head_sha===head&&r.head_branch==="main"&&r.path===".github/workflows/"+PILOT_WORKFLOW&&r.event==="workflow_dispatch"&&r.run_attempt===1&&
    r.actor?.login===OWNER&&r.triggering_actor?.login===OWNER&&["queued","in_progress","waiting","requested","pending","completed"].includes(r.status)&&
    typeof r.created_at==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(r.created_at)&&Number.isFinite(at)&&
    at>=Math.floor(ms(previous.createdAtUtc)/1000)*1000&&at<=clock();
  });
  const dispatchIdentityReconciled=hits.length===4&&verified.length===4;
  return {...base,status:"PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY",workflowDispatches:0,matchingRunIds:hits.map(r=>r.id),matchingRuns:hits.length,
   verifiedMatchingRunIds:verified.map(r=>r.id),unresolvedOriginalQueryCount:4-verified.length,
   dispatchIdentityReconciled,readiness,readback:first.preparedCount===scope.preparedTemplateCount?await readOwner(scope,{readback:true}):null};
 }
 if(!first.eligibleForDispatch)return {...base,status:first.status,workflowDispatches:0,readiness:first};
 const inputs=first.privateChildInputs;
 if(!Array.isArray(inputs)||inputs.length!==4||new Set(inputs.map(x=>x.query_digest)).size!==4)hold("FOUR_PRIVATE_CHILD_HINTS");
 const prior=await history(),digests=inputs.map(x=>x.query_digest),titles=new Set(digests.map(d=>"P5 SOURCE "+d));
 if(prior.some(r=>titles.has(r.display_title)))hold("ALREADY_SUBMITTED_NO_REPLAY");
 if(prior.some(r=>r.status!=="completed"))hold("OTHER_ACTIVE_SOURCE_NO_CANCEL");
 const grant=distinct?await authorizeWave(scope,head):null;
 const grantFresh=()=>{if(distinct&&(!grant||grant.status!=="DISTINCT_R3_OWNER_BUDGET_AND_RECEIVER_VERIFIED"||grant.head!==head||grant.scopeSha256!==digest(JSON.stringify(scope))||!Number.isSafeInteger(grant.expiresAt)||clock()>=grant.expiresAt))hold("DISTINCT_TEST_GRANT_STALE");};
 grantFresh();
 const fresh=clock();await verifyMainAndPause();const final=await readOwner(scope,{routing:true,...(distinct?{priorWaves}:{})});
 if(!final.eligibleForDispatch||JSON.stringify(final.privateChildInputs)!==JSON.stringify(inputs)||Math.abs(clock()-ms(final.observedAtUtc))>60000||clock()-fresh>60000)hold("FINAL_FRESH_SCOPE");
 const submitted=await dispatchProspectivePilotWaveOnce({scope,head,inputs,prior,freshAt:fresh},{
  clock,guard:async()=>{await verifyMainAndPause();grantFresh();},
  commitIntent:intent=>durableWrite(intentFile,intent,"INTENT"),
  submit:input=>gh(["api","--method","POST",ROOT+"/actions/workflows/"+PILOT_WORKFLOW+"/dispatches","--input","-"],JSON.stringify({ref:"main",return_run_details:true,inputs:input})),
  commitAck:receipt=>durableWrite(join(receiptDirectory,"ack-"+receipt.queryDigest+".json"),receipt,"ACK")
 });
 return {...base,...submitted};
}


/** Shared owner-only account/ledger and live callback validation. Historical
 * pure test ports remain isolated. The CLI always calls the existing full
 * envelope/floor/account verifier before returning a context. */
export function validateDistinctR3BudgetContext(budget,account,receiver,at){
 if(receiver?.schema!=="v39.phase2f-workspace-runtime.v1"||receiver.status!=="PASS"||receiver.git_head!==DAY8_R3_SOURCE_PIN||
   receiver.published_deployment!==true||receiver.runtime_owner_mode!=="replit-published-deployment"||receiver.gate05_durable_custody_ready!==true||receiver.provider_mutation!==false)hold("DISTINCT_TEST_PUBLISHED_RECEIVER");
 if(budget?.manifestSha256!==PILOT_MANIFEST||budget.calendarSha256!==PILOT_CALENDAR||budget.readOnlyRepeatableRead!==true||
   budget.unresolvedDatabaseStops!==0||budget.elapsedWindowsReusable!==false||budget.providerBillingVerified!==false)hold("DISTINCT_TEST_LEDGER");
 const b=ms(budget.observedAtUtc),a=ms(account.observedAtUtc),until=Math.min(b+120000,a+120000);
 if(!Number.isSafeInteger(at)||a>at||b>at||until<=at)hold("DISTINCT_TEST_GRANT_STALE");
 return until;
}
export async function readDistinctR3ActualBudget(env=process.env){
 const {completionChildEnvironment,verifyCompletionBudget}=await import("./v39_phase5b_production_completion_986_owner.mjs");
 const connectionString=prospectivePilotProductionDatabaseUrl(completionChildEnvironment("DB_AND_GH",env));
 const {Client}=createRequire(resolve(process.cwd(),"package.json"))("pg");
 const response=await fetch("https://replit-tranvr--hk84164.replit.app/__v39/workspace-runtime",{redirect:"error",signal:AbortSignal.timeout(15000)});
 if(!response.ok)hold("DISTINCT_TEST_PUBLISHED_RECEIVER");
 const receiver=await response.json();
 const accountRun=spawnSync(process.execPath,["review-tools/p6_launch_free_account_audit_v39.mjs"],{env:completionChildEnvironment("FREE_ACCOUNT_ONLY",env),encoding:"utf8",timeout:65000,maxBuffer:1024*1024,stdio:["ignore","pipe","pipe"]});
 if(accountRun.status!==0)hold("DISTINCT_TEST_FREE_ACCOUNT");
 const account=JSON.parse(accountRun.stdout),{readP5BRestBudget}=await import("./v39_phase5b_budget_reconcile_owner.mjs");
 const c=new Client({connectionString,connectionTimeoutMillis:8000,query_timeout:30000});
 let budget;try{await c.connect();budget=await readP5BRestBudget(c);}finally{await c.end();}
 const now=Date.now();verifyCompletionBudget(budget,account,now);validateDistinctR3BudgetContext(budget,account,receiver,now);
 return {budget,account,receiver,now};
}

/** Exact frozen physical charge cell and existing published callback identity.
 * The caller uses verifyCompletionBudget for all envelope/floor/account checks. */
export function validateDistinctR3Grant(scope,head,budget,account,receiver,at){
 checkScope(scope);
 if(!isDistinctR3Wave(scope.originalWave)||head!==DAY8_R3_MAIN||!Number.isSafeInteger(at)||at<ms(scope.prearmOpensUtc)||at>ms(scope.prearmClosesUtc))hold("DISTINCT_TEST_WINDOW");
 const budgetExpiry=validateDistinctR3BudgetContext(budget,account,receiver,at);
 const cells=budget.day8SourceBaseBudgetCells,cell=Array.isArray(cells)&&cells.filter(x=>x.day===scope.plannedDispatchUtc.slice(0,10)&&x.category==="FIDS_BASE_UNITS");
 if(!cell||cell.length!==1||!COUNT(cell[0].plannedUnits)||!COUNT(cell[0].reservedUnits)||cell[0].plannedUnits-cell[0].reservedUnits<scope.maximumApiUnits)hold("DISTINCT_TEST_CATEGORY_CELL");
 const expiresAt=Math.min(budgetExpiry,ms(scope.prearmClosesUtc));
 if(expiresAt<=at)hold("DISTINCT_TEST_GRANT_STALE");
 return Object.freeze({status:"DISTINCT_R3_OWNER_BUDGET_AND_RECEIVER_VERIFIED",head,scopeSha256:digest(JSON.stringify(scope)),expiresAt});
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 let client;
 try{
  const [mode,head,horizon,receiptDirectory,...extra]=process.argv.slice(2);
  const runDayIndex=Number(process.env.P5B_PROSPECTIVE_PILOT_DAY??"5");
  if(extra.length||!MODES.includes(mode)||!CODE(head)||!HORIZONS.includes(horizon)||!Number.isInteger(runDayIndex))hold("CLI_INPUT");
  const wave=process.env.P5B_PROSPECTIVE_TEST_WAVE||undefined;
  const distinct=isDistinctR3Wave(wave);
  const confirm=wave===DAY8_R3_TEST?"OWNER_APPROVED_DAY8_T24_R3_FOUR_ORIGINAL_MAX_8_UNITS_NO_REPLAY":wave===DAY8_R3_T6?"OWNER_APPROVED_DAY8_T6_R3_FOUR_ORIGINAL_MAX_8_UNITS_NO_REPLAY":"OWNER_APPROVED_DAY8_T90_R3_FOUR_ORIGINAL_MAX_8_UNITS_NO_REPLAY";
  if(distinct&&mode==="DISPATCH_FIRST_WINDOW_ONCE"&&process.env.P5B_DISTINCT_TEST_OWNER_CONFIRM!==confirm)hold("DISTINCT_TEST_EXPLICIT_OWNER_CONFIRM");
  const {completionChildEnvironment,verifyCompletionBudget}=await import("./v39_phase5b_production_completion_986_owner.mjs");
  const dbEnv=distinct?completionChildEnvironment("DB_AND_GH",process.env):process.env;
  const connectionString=prospectivePilotProductionDatabaseUrl(dbEnv);
  const {Client}=createRequire(resolve(process.cwd(),"package.json"))("pg");
  const gh=async(args,input)=>{
   const r=spawnSync("gh",args,{input,env:prospectivePilotGithubEnv(process.env),encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024,stdio:["pipe","pipe","pipe"]});
   if(r.status!==0)hold("GH_REQUEST_FAILED_REDACTED");
   if(!r.stdout.trim())return null;try{return JSON.parse(r.stdout);}catch{hold("GH_JSON_REDACTED");}
  };
  const readOwner=async(scope,options)=>{
   client=new Client({connectionString,connectionTimeoutMillis:8000,application_name:"phase5b_prospective_pilot_owner_readonly"});
   try{await client.connect();return await readProspectivePilotOwner(client,scope,options);}finally{await client.end();client=null;}
  };
  const authorizeWave=async(scope,main)=>{
   const {budget,account,receiver,now}=await readDistinctR3ActualBudget(process.env);
   return validateDistinctR3Grant(scope,main,budget,account,receiver,now);
  };
  const r=await runProspectivePilotOwner({mode,head,horizon,receiptDirectory:resolve(receiptDirectory??""),runDayIndex,wave},{gh,readOwner,authorizeWave});
  console.log(JSON.stringify(r));
  if(["DISPATCH_ACK_UNKNOWN_NO_REPLAY","MISSED_ORIGINAL_PREARM_WINDOW_NO_BACKFILL","EXISTING_OR_STOPPED_FIRST_WINDOW_NO_REPLAY"].includes(r.status)||
   r.status==="PRIOR_INTENT_READONLY_RECONCILIATION_NO_REPLAY"&&!r.dispatchIdentityReconciled)process.exitCode=2;
 }catch(e){console.error(/^HOLD_P5B_PROSPECTIVE_PILOT_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_PROSPECTIVE_PILOT_REDACTED_NO_REPLAY");process.exitCode=2;}
 finally{if(client)await client.end().catch(()=>{});}
}
