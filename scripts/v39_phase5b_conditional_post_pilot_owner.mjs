#!/usr/bin/env node
/** Four exact original Day5 or explicitly selected Day8 T6 queries, at most
 * one conditional POST each. Day5 remains the default; an explicit Day8
 * selection never reuses, replaces or retimes the original Day5 journals.
 * Publication is NONPAID. Inspection is read-only, including after raw expiry.
 * Dispatch admits only currently due original routes; caller renews its real
 * budget/free-account audit before each dispatch invocation. No parent flag,
 * secret, timing, identity, retry or historical source is changed. */
import {join,resolve} from "node:path";
import {createRequire} from "node:module";
import {fileURLToPath} from "node:url";
import {P6_PHASE5B_REVIEWED_POLICY_ANCHOR} from "../server/lib/disruption/phase6ReviewedRuntimeCode_v39.mjs";
import {readProspectivePilotScope,DAY8_R3_MAIN,DAY8_R3_T6,DAY8_R3_T90,validateDistinctR3BudgetContext,readDistinctR3ActualBudget,PILOT_WORKFLOW,PILOT_MANIFEST,PILOT_CALENDAR,prospectivePilotProductionDatabaseUrl} from "./v39_phase5b_prospective_source_pilot_owner.mjs";
import {CONDITIONAL_OWNER_REPO,CONDITIONAL_COMMITMENT_VARIABLE,CONDITIONAL_APPROVAL_VARIABLE,
 conditionalOwnerSha as sha,conditionalOwnerExact as exact,conditionalOwnerHold as hold,conditionalOwnerUtc as utc,
 conditionalOwnerPrivateDirectory,conditionalOwnerReadJson,conditionalOwnerDurableWrite,conditionalOwnerGh,
 createConditionalOwnerContext,conditionalOwnerRunHistory,runConditionalOwnerWorkflow,validateConditionalOwnerRun}
 from "./v39_phase5b_conditional_post_commission_owner.mjs";
export const CONDITIONAL_POST_PILOT_MODES=Object.freeze(["PUBLISH_ORIGINAL_T6_GROUPS","INSPECT_ORIGINAL_POSTS","DISPATCH_AND_OBSERVE_ORIGINAL_POSTS","READBACK_ORIGINAL_SETTLEMENTS"]);
export const CONDITIONAL_PAID_WORKFLOW="phase5-one-signed-future-post-v0083-main-manual.yml";
export const CONDITIONAL_PUBLICATION_CONFIRM="PUBLISH_ONE_PROSPECTIVE_CONDITIONAL_POST_NO_PROVIDER";
export const CONDITIONAL_PUBLICATION_STEPS=Object.freeze(["Verify exact prospective conditional group and publish existing POST route","Upload conditional POST publication receipt"]);
export const CONDITIONAL_EXECUTION_STEPS=Object.freeze(["Exactly one future V0083 reviewed OUTCOME GET plus source original","Upload actual conditional POST execution receipt"]);
const ROOT="repos/"+CONDITIONAL_OWNER_REPO,ID=x=>Number.isSafeInteger(x)&&x>0,HASH=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.exec(x)?.[0]===x;
const PUBLICATION_KEYS=["schema","status","repository","headSha","runId","runAttempt","observedAtUtc","policyCommitmentSha256","sourceQuerySha256","runDayIndex","indexRevision","indexSha256","shardIndex","postPacketSha256","routingIntentSha256","childDispatchEarliestUtc","postDispatchEarliestUtc","postDispatchHardLatestUtc","assessmentWatermarkUtc","providerCalls","paidReservations","phase6PaidGo"];
const ZERO_PUBLICATION_KEYS=["schema","status","repository","headSha","runId","runAttempt","observedAtUtc","policyCommitmentSha256","sourceQuerySha256","runDayIndex","indexRevision","indexSha256","signedCandidateCount","actualEligibleCount","postPacketsIssued","providerCalls","paidReservations","phase6PaidGo"];
const ZERO_PUBLICATION_STATUS="CONDITIONAL_POST_PUBLICATION_CENSORED_NO_ELIGIBLE_GROUP";
const EXECUTION_KEYS=["schema","status","repository","headSha","runId","runAttempt","observedAtUtc","postPacketSha256","providerOriginalCommitted","reservedApiUnits","independentlyReadBack","sourceMappingPersisted","verifiedGroupCount","conditionalObserved","physicalObserved","actualPhysicalEventCertified","physicalFieldObservability"];
const PHYSICAL_COUNTS=["originalPostDepartureRows","postGenericScheduledRows","postRevisedRows","postRunwayRows","matchedNativePostObservations","idlessReportedServiceObservations","retainedPrePostNotObserved","reportedGateBeforeRunwayObservations","reportedGateAfterRunwayObservations","actualGateOutNumericCandidates","physicalGateOutLabels","physicalRunwayLabels"];
const PHYSICAL_V2="v39.phase5b.same-original-physical-field-observability.v2",NATIVE_PRE_SCOPE="RETAINED_NATIVE_OPERATING_LEG_PRE_ONLY_EXCLUDES_CONDITIONAL_PRE";
const PHYSICAL_DENOMINATOR_KEYS=["preMatchScope","retainedNativePreHorizonObservations","conditionalPreCoverageAssessed","fullStudyDenominatorCertified"];
const publicationKey=q=>"conditional-post-publish-"+q,childKey=q=>"conditional-post-child-"+q;
function receiptFile(directory,q){return join(directory,publicationKey(q)+"-receipt.json");}

/** Source dispatch journal is routing custody, not proof of collection.
 * The protected publisher independently reads actual committed T6/Packet B. */
export function readConditionalPilotSourceIntent(head,directory,{readOnly=false,runDayIndex=5,originalWave}={}){
 if(originalWave!==undefined&&(originalWave!==DAY8_R3_T6||runDayIndex!==8||head!==DAY8_R3_MAIN))hold("EXACT_DISTINCT_T6_SOURCE");
 const scope=readProspectivePilotScope("T-6h",undefined,runDayIndex,originalWave);
 conditionalOwnerPrivateDirectory(directory,{create:!readOnly});const intent=conditionalOwnerReadJson(join(directory,"day"+scope.runDayIndex+"-T6h-"+(originalWave===DAY8_R3_T6?"r3-distinct-window":"first-window")+".json"));
 if(!exact(intent,["schema","reviewedMainSha","scopeSha256","createdAtUtc","queryDigests","dispatchAttempted","automaticRetry"])||
  intent.schema!=="v39.phase5b.prospective-source-pilot-intent.v1"||intent.reviewedMainSha!==head||intent.scopeSha256!==sha(JSON.stringify(scope))||
  intent.dispatchAttempted!==true||intent.automaticRetry!==false||!Array.isArray(intent.queryDigests)||intent.queryDigests.length!==4||intent.queryDigests.some(q=>!HASH(q))||
  new Set(intent.queryDigests).size!==4||utc(intent.createdAtUtc)<utc(scope.prearmOpensUtc)||utc(intent.createdAtUtc)>utc(scope.prearmClosesUtc))hold("FOUR_ORIGINAL_T6_SOURCE_INTENTS");
 const queries=intent.queryDigests.map(queryDigest=>{
  const ack=conditionalOwnerReadJson(join(directory,"ack-"+queryDigest+".json"));
  if(!exact(ack,["schema","queryDigest","runId","reviewedMainSha"])||ack.schema!=="v39.phase5b.prospective-source-pilot-ack.v1"||
   ack.queryDigest!==queryDigest||ack.reviewedMainSha!==head||!ID(ack.runId))hold("FOUR_ORIGINAL_T6_SOURCE_ACKS");
  return {queryDigest,sourceRunId:ack.runId};
 });
 if(new Set(queries.map(q=>q.sourceRunId)).size!==4)hold("DUPLICATE_SOURCE_RUN");
 return {scope,intent,queries};
}
export function validateConditionalPublicationReceipt(x,proof,{queryDigest,policyCommitmentSha256,scope}){
 if(x?.status===ZERO_PUBLICATION_STATUS){
  if(!exact(x,ZERO_PUBLICATION_KEYS)||x.schema!=="v39.phase5b.conditional-post-publication-readback.v1"||x.repository!==CONDITIONAL_OWNER_REPO||
   x.headSha!==proof.head||x.runId!==String(proof.runId)||x.runAttempt!==1||x.runDayIndex!==scope.runDayIndex||x.sourceQuerySha256!==queryDigest||x.policyCommitmentSha256!==policyCommitmentSha256||
   !ID(x.indexRevision)||x.indexRevision>100000||!HASH(x.indexSha256)||!Number.isSafeInteger(x.signedCandidateCount)||x.signedCandidateCount<0||x.signedCandidateCount>384||
   x.actualEligibleCount!==0||x.postPacketsIssued!==0||x.providerCalls!==0||x.paidReservations!==0||x.phase6PaidGo!==false)hold("ZERO_ELIGIBLE_RECEIPT_SCOPE");
  const at=utc(x.observedAtUtc);if(at<proof.startedAt||at>proof.completedAt+999||at>proof.now||at<utc(scope.serviceWindowEndUtc)-6*3600000)hold("ZERO_ELIGIBLE_ACTUAL_CLOCK");return x;
 }
 if(!exact(x,PUBLICATION_KEYS)||x.schema!=="v39.phase5b.conditional-post-publication-readback.v1"||x.status!=="CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO"||
  x.repository!==CONDITIONAL_OWNER_REPO||x.headSha!==proof.head||x.runId!==String(proof.runId)||x.runAttempt!==1||x.runDayIndex!==scope.runDayIndex||
  x.sourceQuerySha256!==queryDigest||x.policyCommitmentSha256!==policyCommitmentSha256||
  ![x.indexSha256,x.postPacketSha256,x.routingIntentSha256].every(HASH)||![x.indexRevision,x.shardIndex].every(n=>ID(n)&&n<=100000)||
  x.providerCalls!==0||x.paidReservations!==0||x.phase6PaidGo!==false)hold("PUBLICATION_RECEIPT_SCOPE");
 const observed=utc(x.observedAtUtc),child=utc(x.childDispatchEarliestUtc),first=utc(x.postDispatchEarliestUtc),last=utc(x.postDispatchHardLatestUtc),W=utc(x.assessmentWatermarkUtc),service=utc(scope.serviceStartUtc);
 if(observed<proof.startedAt||observed>proof.completedAt+999||observed>proof.now||observed+120000>=child||child!==W-900000||first!==W-300000||last!==W-60000||
  W<service+7200000||W>=utc(scope.serviceWindowEndUtc)+7200000)hold("ORIGINAL_CONDITIONAL_POST_CLOCKS");
 return x;
}
export function conditionalPilotChildInputs(x){
 if(![5,8].includes(x?.runDayIndex))hold("EXACT_CONDITIONAL_PILOT_DAY");
 return {
 frozen_future_post_packet:"PRIVATE_STORED",private_transport:"stored-current",private_confirm:"ONE_CURRENT_PRIVATE_POST_ORIGINAL_V0083_MAX_TWO_UNITS",
 run_day:String(x.runDayIndex),index_revision:String(x.indexRevision),index_sha256:x.indexSha256,shard_index:String(x.shardIndex),post_packet_sha256:x.postPacketSha256,
 route_sha256:x.routingIntentSha256,confirm:"ONE_SIGNED_FUTURE_POST_V0083_MAX_2_UNITS_NO_RETRY"
};}
export function validateConditionalExecutionReceipt(x,proof,publication){
 if(!exact(x,EXECUTION_KEYS)||x.schema!=="v39.phase5b.conditional-post-execution-readback.v1"||x.status!=="CONDITIONAL_POST_ACTUAL_ORIGINAL_AND_DURABLE_TARGET_VERIFIED"||
  x.repository!==CONDITIONAL_OWNER_REPO||x.headSha!==proof.head||x.runId!==String(proof.runId)||x.runAttempt!==1||x.postPacketSha256!==publication.postPacketSha256||
  x.providerOriginalCommitted!==true||x.reservedApiUnits!==2||x.independentlyReadBack!==true||x.sourceMappingPersisted!==false||x.verifiedGroupCount!==1||
  x.conditionalObserved!==1||x.physicalObserved!==0||x.actualPhysicalEventCertified!==false)hold("ACTUAL_CONDITIONAL_EXECUTION_RECEIPT");
 const o=x.physicalFieldObservability;
 const hasDenominator=o?.schema===PHYSICAL_V2;
 if(!exact(o,["schema","status",...PHYSICAL_COUNTS,...(hasDenominator?PHYSICAL_DENOMINATOR_KEYS:[])])||
  !["v39.phase5b.same-original-physical-field-observability.v1",PHYSICAL_V2].includes(o.schema)||o.status!=="REPORTED_FIELDS_UNVERIFIED_PHYSICAL_LABEL"||
  PHYSICAL_COUNTS.some(k=>!Number.isSafeInteger(o[k])||o[k]<0)||["actualGateOutNumericCandidates","physicalGateOutLabels","physicalRunwayLabels"].some(k=>o[k]!==0))hold("SAME_ORIGINAL_REPORTED_FIELD_OBSERVABILITY");
 if(hasDenominator&&(o.preMatchScope!==NATIVE_PRE_SCOPE||!Number.isSafeInteger(o.retainedNativePreHorizonObservations)||o.retainedNativePreHorizonObservations<0||
  o.matchedNativePostObservations+o.idlessReportedServiceObservations>o.retainedNativePreHorizonObservations||
  o.conditionalPreCoverageAssessed!==false||o.fullStudyDenominatorCertified!==false))hold("SAME_ORIGINAL_NATIVE_PRE_DENOMINATOR");
 const at=utc(x.observedAtUtc);if(at<proof.startedAt||at>proof.completedAt+999||at>proof.now||at<utc(publication.assessmentWatermarkUtc))hold("ACTUAL_CONDITIONAL_SETTLEMENT_CLOCK");return x;
}
function childAck(directory,q,head,publication){
 const key=childKey(q),intent=conditionalOwnerReadJson(join(directory,key+"-intent.json")),ack=conditionalOwnerReadJson(join(directory,key+"-ack.json"));
 const scopeSha256=sha(JSON.stringify({head,workflow:CONDITIONAL_PAID_WORKFLOW,inputs:conditionalPilotChildInputs(publication)}));
 if(!intent&&ack)hold("POST_ACK_WITHOUT_INTENT");
 if(intent&&(!exact(intent,["schema","headSha","scopeSha256","createdAtUtc","dispatchAttempted","automaticRetry"])||
  intent.schema!=="v39.phase5b.conditional-owner-intent.v1"||intent.headSha!==head||intent.scopeSha256!==scopeSha256||intent.dispatchAttempted!==true||intent.automaticRetry!==false||
  utc(intent.createdAtUtc)<utc(publication.childDispatchEarliestUtc)||utc(intent.createdAtUtc)>=utc(publication.postDispatchHardLatestUtc)))hold("POST_ORIGINAL_INTENT_SCOPE");
 if(ack&&(!exact(ack,["schema","headSha","scopeSha256","runId"])||ack.schema!=="v39.phase5b.conditional-owner-ack.v1"||ack.headSha!==head||ack.scopeSha256!==scopeSha256||!ID(ack.runId)))hold("POST_ORIGINAL_ACK_SCOPE");
 if(intent&&!ack)hold("POST_ACK_UNKNOWN_NO_REPLAY");return ack;
}

// I157/T154: resolve only a verified original T6 packet while its temporary
// source link is lawful. Never return or persist the resulting group mapping.
// Parameters after the explicit operation are the frozen manifest/day/window;
// the disposable PG16 fixture uses its own synthetic manifest and clock.
export const CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL=`
 SELECT q.query_digest,q.query_key,q.github_run_id source_run_id,
  coalesce(b.source_expires_at_utc>clock_timestamp() AND r.raw_expired_at_utc IS NULL AND r.raw_payload IS NOT NULL
   AND r.raw_persisted_at_utc+interval '24 hours'>clock_timestamp(),false) source_retained,
  coalesce(t.state='VERIFIED_ON_TIME' AND t.verified_snapshot_id=s.id
   AND t.verified_receipt_sha256 ~ '^[a-f0-9]{64}$' AND t.selected_native_t_utc=s.selected_t_milestone_utc
   AND t.prediction_cutoff_utc=s.prediction_cutoff_utc AND t.reviewed_source_rights_sha256=b.rights_review_sha256
   AND t.source_expires_at_utc=b.source_expires_at_utc AND b.bound_at_utc<=s.created_at
   AND s.created_at<s.prediction_cutoff_utc AND t.verified_at_utc>=s.created_at
   AND t.verified_at_utc<=transaction_timestamp(),false) verified_task,
  f.group_id::text,least(b.source_expires_at_utc,r.raw_persisted_at_utc+interval '24 hours',l.expires_at_utc,pol.valid_until_utc,f.research_expiry_utc) evidence_expires_at_utc
 FROM clean.phase5_fids_allowed_query_v39 q
 LEFT JOIN clean.phase5_fids_original_binding_v39 b ON b.manifest_sha256=q.manifest_sha256 AND b.query_digest=q.query_digest
  AND b.rights_review_sha256=q.rights_review_sha256
 LEFT JOIN clean.fids_query_response r ON r.population_query_id=b.population_query_id AND r.response_hash=b.response_hash
 LEFT JOIN clean.phase5_cd_pre_task_v39 t ON t.manifest_sha256=q.manifest_sha256 AND t.horizon='T-6h'
  AND t.source_population_query_id=b.population_query_id::text AND t.source_response_sha256=b.response_hash AND t.packet_sha256=$2
 LEFT JOIN clean.flight_snapshots s ON s.id=t.verified_snapshot_id AND s.horizon='T-6h' AND s.prediction_state='PRE_DEPARTURE'
  AND s.population_query_id=b.population_query_id::text AND s.fids_response_hash=b.response_hash
  AND s.flight_instance_id=$3 AND s.selected_t_milestone_utc=$4::timestamptz AND s.frame_hash=$5
 LEFT JOIN phase7_private.pre_source_link_v39 l ON l.snapshot_id=s.id AND l.expires_at_utc>clock_timestamp()
  AND l.expires_at_utc<=b.source_expires_at_utc AND b.source_expires_at_utc>clock_timestamp()
 LEFT JOIN phase7_private.pre_fragment_v39 f ON f.row_id=l.row_id AND f.horizon='T-6h' AND f.cohort_bucket=$7::int-1 AND f.split='train'
 LEFT JOIN phase7_private.pre_preservation_policy_v39 pol ON pol.manifest_sha256=q.manifest_sha256
  AND pol.contract_sha256=f.contract_sha256 AND pol.profile_sha256=f.profile_sha256 AND pol.rights_sha256=b.rights_review_sha256
 WHERE q.query_digest=$1 AND q.manifest_sha256=$6 AND q.run_day_index=$7::int AND q.horizon='T-6h'
  AND q.planned_dispatch_utc=$8::timestamptz ORDER BY t.task_id LIMIT 2`;

/** Existing derived bytes only. Expired payloads and links never leave PG.
 * At most 64 groups / 192 fragments are admitted for the separate day census. */
export const CONDITIONAL_PILOT_DERIVED_GROUP_SQL=`
 SELECT f.group_id::text,f.row_id::text,f.horizon,f.cohort_bucket,f.split,f.contract_sha256,f.profile_sha256,
  f.research_expiry_utc,f.packet_sha256,
  CASE WHEN f.research_expiry_utc>clock_timestamp() AND octet_length(f.packet_bytes)<=65536 THEN f.packet_bytes END packet_bytes,
  p.contract_version,p.feature_dictionary_sha256,p.research_expiry_utc policy_research_expiry_utc,
  p.feature_bucket_limits,p.label_bucket_limits,
  b.packet_id::text bundle_id,b.bundle_sha256,b.approval_sha256,b.row_count,b.research_expiry_utc bundle_expiry_utc,b.created_at_utc bundle_created_at_utc,
  CASE WHEN b.research_expiry_utc>clock_timestamp() AND octet_length(b.payload_bytes)<=196608 THEN b.payload_bytes END bundle_bytes
 FROM phase7_private.pre_fragment_v39 f
 LEFT JOIN phase7_private.pre_preservation_policy_v39 p ON p.manifest_sha256=$2
  AND p.contract_sha256=f.contract_sha256 AND p.profile_sha256=f.profile_sha256
 LEFT JOIN phase7_private.derived_release_bundle_v39 b ON b.packet_id=f.group_id
 WHERE f.group_id=ANY($1::uuid[]) ORDER BY f.group_id,CASE f.horizon WHEN 'T-24h' THEN 1 WHEN 'T-6h' THEN 2 ELSE 3 END LIMIT 193`;
// I164/T161: parameterized day and zero-based cohort must be exercised by
// the actual disposable PG16 fixture, alongside the existing anchor SQL.
export const CONDITIONAL_PILOT_CALENDAR_DAY_SQL="SELECT scheduled_start_utc,calendar_hash FROM clean.adb_phase6_calendar_day WHERE run_day_index=$1";
export const CONDITIONAL_PILOT_RETAINED_COHORT_SQL="SELECT DISTINCT f.group_id::text FROM phase7_private.pre_fragment_v39 f JOIN phase7_private.derived_release_bundle_v39 b ON b.packet_id=f.group_id WHERE f.cohort_bucket=$1::integer AND f.split='train' AND f.research_expiry_utc>clock_timestamp() AND CASE WHEN b.research_expiry_utc>clock_timestamp() AND octet_length(b.payload_bytes)<=196608 THEN convert_from(b.payload_bytes,'UTF8')::jsonb->>'schema'='v39.phase7.conditional-schedule-derived-bundle.v1' ELSE false END ORDER BY f.group_id::text LIMIT 65";
const UUID=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.exec(x)?.[0]===x;
const canonical=x=>x===null||typeof x!=="object"?JSON.stringify(x):Array.isArray(x)?"["+x.map(canonical).join(",")+"]":"{"+Object.keys(x).sort().map(k=>JSON.stringify(k)+":"+canonical(x[k])).join(",")+"}";
const dbUtc=x=>new Date(utc(x instanceof Date?x.toISOString():x)).toISOString();
function boundedJson(bytes,expected,max){
 if(!Buffer.isBuffer(bytes)||bytes.length<2||bytes.length>max||!HASH(expected)||sha(bytes)!==expected)hold("SETTLEMENT_STORED_BODY_HASH");
 try{return JSON.parse(bytes.toString("utf8"));}catch{hold("SETTLEMENT_STORED_JSON");}
}
/** Pure, bounded check of the existing durable envelope against every actual
 * retained PRE row. Its return value contains no group, row or source map. */
export function projectConditionalPilotDerivedGroup(rows,{day=5,policySha256=null,observedAtUtc,settlementNotBeforeUtc=null,settlementObservedAtUtc=null}={}){
 const at=utc(observedAtUtc),empty={durableConditionalBundleVerified:false,retainedPreRows:0,conditionalObserved:0,physicalObserved:0,bodyHashesVerified:false,researchExpiryUtc:null};
 if(!Array.isArray(rows)||rows.length>3)hold("SETTLEMENT_GROUP_BOUND");
 if(!rows.length)return {...empty,status:"DERIVED_GROUP_ABSENT"};
 const first=rows[0],seen=new Set(),fragments=[];
 for(const r of rows){
  if(!UUID(r.group_id)||r.group_id!==first.group_id||!UUID(r.row_id)||seen.has(r.horizon)||!["T-24h","T-6h","T-90m"].includes(r.horizon)||
   r.cohort_bucket!==day-1||r.split!=="train"||!HASH(r.contract_sha256)||!HASH(r.profile_sha256)||r.contract_sha256!==first.contract_sha256||r.profile_sha256!==first.profile_sha256||
   dbUtc(r.research_expiry_utc)!==dbUtc(first.research_expiry_utc)||dbUtc(r.research_expiry_utc)!==dbUtc(r.policy_research_expiry_utc))hold("SETTLEMENT_EXACT_DERIVED_GROUP");
  if(utc(dbUtc(r.research_expiry_utc))<=at)return {...empty,status:"DERIVED_RESEARCH_EXPIRED"};
  const p=boundedJson(r.packet_bytes,r.packet_sha256,65536),row=p?.rows?.[0];
  if(!exact(p,["schema","packetId","contractVersion","featureDictionarySha256","rows"])||p.schema!=="v39.phase6.phase7-derived-release-packet.v1"||!UUID(p.packetId)||
   p.contractVersion!==r.contract_version||p.featureDictionarySha256!==r.feature_dictionary_sha256||!HASH(p.featureDictionarySha256)||!Array.isArray(p.rows)||p.rows.length!==1||
   !exact(row,["releaseRowId","horizon","cohortBucket","split","featureBuckets","labelBuckets","missingness","qualityFlags","censoring"])||
   row.releaseRowId!==r.row_id||row.horizon!==r.horizon||row.cohortBucket!==day-1||row.split!=="train"||row.censoring!=="not_due"||
   !Number.isSafeInteger(row.qualityFlags)||row.qualityFlags<0||row.qualityFlags>=0x10000000||
   !exact(row.featureBuckets,Object.keys(r.feature_bucket_limits??{}))||!exact(row.labelBuckets,Object.keys(r.label_bucket_limits??{}))||
   !exact(row.missingness,[...Object.keys(row.featureBuckets),...Object.keys(row.labelBuckets)]))hold("SETTLEMENT_RETAINED_PRE_SHAPE");
  for(const [k,limit] of Object.entries({...r.feature_bucket_limits,...r.label_bucket_limits})){
   const value=Object.hasOwn(row.featureBuckets,k)?row.featureBuckets[k]:row.labelBuckets[k];
   if(!Number.isSafeInteger(limit)||limit<2||limit>4096||row.missingness[k]!== (value===null)||
    Object.hasOwn(row.labelBuckets,k)&&value!==null||value!==null&&(!Number.isSafeInteger(value)||value<0||value>=limit))hold("SETTLEMENT_RETAINED_PRE_BUCKET");
  }
  seen.add(r.horizon);fragments.push(row);
 }
 const base={...empty,retainedPreRows:rows.length,bodyHashesVerified:true,researchExpiryUtc:dbUtc(first.research_expiry_utc)};
 if(!first.bundle_id)return {...base,status:"CONDITIONAL_BUNDLE_NOT_PRESENT"};
 if(utc(dbUtc(first.bundle_expiry_utc))<=at)return {...base,status:"CONDITIONAL_BUNDLE_RESEARCH_EXPIRED"};
 if(settlementNotBeforeUtc!==null&&(utc(dbUtc(first.bundle_created_at_utc))<utc(settlementNotBeforeUtc)||utc(dbUtc(first.bundle_created_at_utc))>at)||
  settlementObservedAtUtc!==null&&utc(dbUtc(first.bundle_created_at_utc))>utc(settlementObservedAtUtc)+999)hold("SETTLEMENT_ORIGINAL_OPERATION_CLOCK");
 if(!seen.has("T-24h")||!seen.has("T-6h")||first.bundle_id!==first.group_id||!HASH(first.approval_sha256)||first.row_count!==rows.length||
  dbUtc(first.bundle_expiry_utc)!==base.researchExpiryUtc||rows.some(r=>r.bundle_sha256!==first.bundle_sha256||r.bundle_id!==first.bundle_id))hold("SETTLEMENT_BUNDLE_GROUP_BINDING");
 const b=boundedJson(first.bundle_bytes,first.bundle_sha256,196608),p=b?.packet,a=b?.paired,c=b?.conditional;
 const ordered=fragments.sort((x,y)=>["T-24h","T-6h","T-90m"].indexOf(x.horizon)-["T-24h","T-6h","T-90m"].indexOf(y.horizon));
 const expectedRows=ordered.map(r=>({...r,censoring:"censored",qualityFlags:r.qualityFlags|0x10000000}));
 if(!exact(b,["schema","packet","paired","conditional"])||b.schema!=="v39.phase7.conditional-schedule-derived-bundle.v1"||
  !exact(p,["schema","packetId","contractVersion","featureDictionarySha256","rows"])||p.schema!=="v39.phase6.phase7-derived-release-packet.v1"||
  p.packetId!==first.group_id||p.contractVersion!==first.contract_version||p.featureDictionarySha256!==first.feature_dictionary_sha256||canonical(p.rows)!==canonical(expectedRows)||
  !exact(a,["schema","packetSha256","reviewEvidenceSha256","groups","sourceMappingPersisted","approvedForUse"])||a.schema!=="v39.phase7.paired-derived-association-reviewed.v1"||
  a.packetSha256!==sha(canonical(p))||!HASH(a.reviewEvidenceSha256)||a.sourceMappingPersisted!==false||a.approvedForUse!==true||
  canonical(a.groups)!==canonical([{groupId:first.group_id,split:"train",rows:expectedRows.map(r=>({horizon:r.horizon,releaseRowId:r.releaseRowId}))}])||
  !exact(c,["schema","policySha256","derivedPacketSha256","targetName","primaryHorizon","assessment","physicalGateOutCertified","rows"])||
  c.schema!=="v39.phase7.conditional-schedule-target.v1"||!HASH(c.policySha256)||policySha256!==null&&c.policySha256!==policySha256||c.derivedPacketSha256!==a.packetSha256||
  c.targetName!=="provider_schedule_revision_abs_ge_15_min"||c.primaryHorizon!=="T-6h"||c.assessment!=="FIRST_T_PLUS_2H"||c.physicalGateOutCertified!==false||
  !Array.isArray(c.rows)||c.rows.length!==1||!exact(c.rows[0],["releaseRowId","value","censoring"])||c.rows[0].releaseRowId!==expectedRows.find(r=>r.horizon==="T-6h").releaseRowId||
  ![0,1].includes(c.rows[0].value)||c.rows[0].censoring!=="observed")hold("SETTLEMENT_CONDITIONAL_BYTES_OR_PHYSICAL_LABEL_DRIFT");
 return {...base,status:"EXACT_RETAINED_CONDITIONAL_BUNDLE_VERIFIED",durableConditionalBundleVerified:true,conditionalObserved:1};
}

export const CONDITIONAL_PILOT_STORED_POST_SQL="SELECT run_day_index,kind,content_sha256,retention_not_after_utc,CASE WHEN retention_not_after_utc>clock_timestamp() AND octet_length(payload_bytes)<=100000 THEN payload_bytes END payload_bytes FROM phase6_private.frozen_native_packet_v39 WHERE logical_path=$1 AND manifest_sha256=$2 LIMIT 2";
/** Shared exact original-operation verifier. The caller must supply an independently authenticated and scoped read-only session/adapter. Never persist the transient group/source link. */
export async function readConditionalPilotOriginalOperation(client,{scope,operation:o,at,seenGroups=new Set()}){
 const day=scope.runDayIndex;
   if(!HASH(o.queryDigest)||!ID(o.sourceRunId)||!HASH(o.publication?.postPacketSha256)||!ID(o.publicationRunId)||
    o.childRunId!==null&&!ID(o.childRunId)||typeof o.executionVerified!=="boolean"||o.executionVerified&&!ID(o.childRunId))hold("SETTLEMENT_OPERATION_SCOPE");
   const base={queryDigest:o.queryDigest,sourceRunId:o.sourceRunId,publicationRunId:o.publicationRunId,postRunId:o.childRunId,
    postPacketSha256:o.publication.postPacketSha256,workflowExecutionVerified:o.executionVerified,durableConditionalBundleVerified:false,
    rawSourceScopeCurrentlyAvailable:false,bodyHashesVerified:false,retainedPreRows:0,conditionalObserved:0,physicalObserved:0};
   const stored=(await client.query(CONDITIONAL_PILOT_STORED_POST_SQL,
    ["data-collection/phase5/frozen/post_conditional_"+o.queryDigest+".json",PILOT_MANIFEST])).rows;
   if(stored.length!==1){return {...base,status:"ORIGINAL_POST_PRIVATE_SCOPE_NOT_RETAINED"};}
   const r=stored[0];if(r.run_day_index!==day||r.kind!=="POST_PACKET"||r.content_sha256!==o.publication.postPacketSha256)hold("SETTLEMENT_PUBLISHED_PACKET_DRIFT");
   if(utc(dbUtc(r.retention_not_after_utc))<=utc(at)){return {...base,status:"ORIGINAL_POST_PRIVATE_SCOPE_EXPIRED"};}
   const packet=boundedJson(r.payload_bytes,r.content_sha256,100000),binding=packet.conditionalPostSourceBinding,p=packet.reviewed;
   if(packet.schema!=="v39.phase5.github-future-post-reviewed-release.v1"||packet.approvedCodeSha!==P6_PHASE5B_REVIEWED_POLICY_ANCHOR||packet.nativePostSourceBinding!==undefined||
    binding?.schema!=="v39.phase6.conditional-post-source-binding.v1"||binding.queryDigestSha256!==o.queryDigest||!HASH(binding.prePacketSha256)||!HASH(binding.policySha256)||
    binding.assessmentWatermarkUtc!==o.publication.assessmentWatermarkUtc||p?.manifestSha256!==PILOT_MANIFEST||p.runDayIndex!==day||
    p.postDispatchEarliestUtc!==o.publication.postDispatchEarliestUtc||p.postDispatchHardLatestUtc!==o.publication.postDispatchHardLatestUtc||
    p.plannedSourceFromUtc!==scope.serviceStartUtc||p.plannedSourceToUtc!==scope.serviceWindowEndUtc||
    !/^leg:g5a:[a-f0-9]{64}$/.test(p.flightInstanceId??"")||!HASH(p.reviewedFrameSha256)||
    utc(p.expectedSelectedTNativeUtc)+7200000!==utc(binding.assessmentWatermarkUtc))hold("SETTLEMENT_FROZEN_POST_SCOPE");
   const pre=Buffer.from(binding.prePacketBase64??"","base64"),prePacket=boundedJson(pre,binding.prePacketSha256,70000);
   if(pre.toString("base64")!==binding.prePacketBase64||prePacket.schema!=="v39.phase5.github-conditional-witnessed-later-pre-reviewed.v1"||
    prePacket.reviewedCodeSha!==P6_PHASE5B_REVIEWED_POLICY_ANCHOR)hold("SETTLEMENT_ORIGINAL_PRE_POLICY_ANCHOR");
   const anchors=(await client.query(CONDITIONAL_PILOT_SETTLEMENT_ANCHOR_SQL,[o.queryDigest,binding.prePacketSha256,p.flightInstanceId,p.expectedSelectedTNativeUtc,p.reviewedFrameSha256,PILOT_MANIFEST,day,scope.plannedDispatchUtc])).rows;
   if(anchors.length!==1||anchors[0].query_digest!==o.queryDigest||!scope.queryKeys.includes(anchors[0].query_key)||anchors[0].source_run_id!==String(o.sourceRunId))hold("SETTLEMENT_ORIGINAL_T6_OPERATION_BINDING");
   const a=anchors[0];if(a.source_retained!==true||a.verified_task!==true||!a.group_id||!a.evidence_expires_at_utc||utc(dbUtc(a.evidence_expires_at_utc))<=utc(at)){
    return {...base,status:"ORIGINAL_T6_LIVE_LINK_OR_VERIFIED_PRE_UNAVAILABLE"};
   }
   if(!UUID(a.group_id)||seenGroups.has(a.group_id))hold("SETTLEMENT_DUPLICATE_OR_INVALID_GROUP");seenGroups.add(a.group_id);
   const rows=(await client.query(CONDITIONAL_PILOT_DERIVED_GROUP_SQL,[[a.group_id],PILOT_MANIFEST])).rows;
   if(o.executionVerified&&typeof o.executionObservedAtUtc!=="string")hold("SETTLEMENT_EXECUTION_OBSERVATION_REQUIRED");
   const derived=projectConditionalPilotDerivedGroup(rows,{day,policySha256:binding.policySha256,observedAtUtc:at,
    settlementNotBeforeUtc:binding.assessmentWatermarkUtc,settlementObservedAtUtc:o.executionVerified?o.executionObservedAtUtc:null});
   const expiry=Math.min(utc(dbUtc(a.evidence_expires_at_utc)),utc(dbUtc(r.retention_not_after_utc)));
   return {...base,...derived,rawSourceScopeCurrentlyAvailable:true,exactPublishedGroupIndependentlyVerified:derived.durableConditionalBundleVerified,
    evidenceExpiresAtUtc:new Date(expiry).toISOString()};
}

/** Independent owner readback; GH-proved operations are its sole input.
 * Source-scoped resolution stays transient. After lawful link expiry only
 * the separate exact-day derived-cohort census can be observed anew. */
export async function readConditionalPilotOwnerSettlements(client,{head,scope,operations}){
 if(!/^[a-f0-9]{40}$/.test(head??"")||![5,8].includes(scope?.runDayIndex)||JSON.stringify(scope)!==JSON.stringify(readProspectivePilotScope("T-6h",undefined,scope.runDayIndex,scope.originalWave))||!Array.isArray(operations)||operations.length>4||
  new Set(operations.map(o=>o.queryDigest)).size!==operations.length)hold("SETTLEMENT_OWNER_SCOPE");
 const day=scope.runDayIndex;
 const session=client;let databaseCalls=0;client={query(...args){databaseCalls++;return session.query(...args);}};
 let tx=false;const rollback=async()=>{tx=false;try{await client.query("ROLLBACK");}catch{hold("SETTLEMENT_ROLLBACK_ACK_UNKNOWN");}};
 try{
  tx=true;await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");await client.query("SET LOCAL statement_timeout='25000ms'");await client.query("SET LOCAL lock_timeout='2000ms'");
  const w=(await client.query("SELECT current_database() db,current_user actor,session_user login,current_setting('server_version_num')::int version,current_setting('transaction_read_only') ro,pg_is_in_recovery() replica,clock_timestamp() at")).rows[0];
  if(w?.db!=="neondb"||w.actor!=="neondb_owner"||w.login!=="neondb_owner"||w.ro!=="on"||w.replica!==false||!Number.isSafeInteger(w.version)||w.version<160000||w.version>=170000)hold("SETTLEMENT_OWNER_READONLY_CONTEXT");
  const at=dbUtc(w.at),auth=(await client.query("SELECT manifest_sha256,calendar_hash FROM clean.adb_phase6_authorization WHERE enabled AND revoked_at_utc IS NULL")).rows;
  const days=(await client.query(CONDITIONAL_PILOT_CALENDAR_DAY_SQL,[day])).rows;
  if(auth.length!==1||auth[0].manifest_sha256!==PILOT_MANIFEST||!HASH(auth[0].calendar_hash)||day===8&&auth[0].calendar_hash!==PILOT_CALENDAR||days.length!==1||days[0].calendar_hash!==auth[0].calendar_hash||dbUtc(days[0].scheduled_start_utc)!==scope.serviceStartUtc)hold("SETTLEMENT_ORIGINAL_DAY_AUTHORIZATION");
  const out=[],seenGroups=new Set();let minimumExpiry=Infinity;
  for(const o of operations){
   const value=await readConditionalPilotOriginalOperation(client,{scope,operation:o,at,seenGroups});
   if(value.evidenceExpiresAtUtc)minimumExpiry=Math.min(minimumExpiry,utc(value.evidenceExpiresAtUtc));
   out.push(value);
  }
  // This query deliberately does not join operational/source identifiers.
  // It is an independent day-cohort retention observation, never a substitute
  // for the original per-operation receipt after lawful links expire.
  const retained=(await client.query(CONDITIONAL_PILOT_RETAINED_COHORT_SQL,[day-1])).rows;
  if(retained.length>64||retained.some(r=>!UUID(r.group_id)))hold("SETTLEMENT_DAY_COHORT_BOUND");
  const dayRows=retained.length?(await client.query(CONDITIONAL_PILOT_DERIVED_GROUP_SQL,[retained.map(r=>r.group_id),PILOT_MANIFEST])).rows:[];
  if(dayRows.length>192)hold("SETTLEMENT_DAY_FRAGMENT_BOUND");
  const dayGroups=retained.map(g=>projectConditionalPilotDerivedGroup(dayRows.filter(r=>r.group_id===g.group_id),{day,observedAtUtc:at}));
  const completed=dbUtc((await client.query("SELECT clock_timestamp() at")).rows[0]?.at);
  if(utc(completed)<utc(at)||utc(completed)-utc(at)>60000||minimumExpiry<=utc(completed)||dayGroups.some(g=>g.researchExpiryUtc&&utc(g.researchExpiryUtc)<=utc(completed)))hold("SETTLEMENT_READBACK_STALE_OR_EXPIRED");
  const verified=out.filter(o=>o.workflowExecutionVerified&&o.exactPublishedGroupIndependentlyVerified).length;
  // A successful workflow artifact is not this owner session's durable proof.
  // Only retry an independent read while its exact, lawful mapping is live.
  const liveUnverifiedExecutedGroups=out.filter(o=>o.workflowExecutionVerified&&o.rawSourceScopeCurrentlyAvailable&&!o.exactPublishedGroupIndependentlyVerified).length;
  const available=out.every(o=>o.rawSourceScopeCurrentlyAvailable),result={schema:"v39.phase5b.original-post-owner-settlement-readback.v1",observedAtUtc:completed,
   expectedPublishedGroups:operations.length,admittedGroups:operations.filter(o=>o.childRunId!==null).length,independentlyVerifiedGroups:verified,liveUnverifiedExecutedGroups,
   actualDurableConditionalEvidenceVerified:verified>0,currentExactOperationVerificationAvailable:available,historicalExactOperationReadbackRequired:!available,
   minimumEvidenceExpiryUtc:Number.isFinite(minimumExpiry)?new Date(minimumExpiry).toISOString():null,operations:out,
   ["retainedDay"+day+"Cohort"]:{scope:"DAY"+day+"_COHORT_NOT_EXACT_ORIGINAL_OPERATION_ATTRIBUTION",conditionalBundleCount:dayGroups.filter(g=>g.durableConditionalBundleVerified).length,
    retainedPreRows:dayGroups.reduce((n,g)=>n+g.retainedPreRows,0),physicalObserved:0,exactOriginalOperationAttribution:false},
   sourceMappingPersisted:false,actualPhysicalEventCertified:false,trainingEligibilityCertified:false,scientificFamilyClosureGranted:false,phase6PaidGo:false,providerCalls:0,databaseWrites:0};
  await rollback();return {...result,databaseReadOnly:true,databaseCallsByOwner:databaseCalls};
 }finally{if(tx)await rollback();}
}

/** Independent existing reconciled budget and one exact, already signed
 * outcome publication. No new provider route or POST schedule. */
export function validateDistinctR3PostGrant(scope,head,publication,budget,account,receiver,at){
 if(head!==DAY8_R3_MAIN||JSON.stringify(scope)!==JSON.stringify(readProspectivePilotScope("T-6h",undefined,8,DAY8_R3_T6))||
   publication?.headSha!==head||publication.runDayIndex!==8||publication.status!=="CONDITIONAL_POST_PACKET_AND_DAY_APPEND_VERIFIED_NO_GO"||
   !HASH(publication.sourceQuerySha256)||!HASH(publication.postPacketSha256)||!HASH(publication.policyCommitmentSha256)||
   !Number.isSafeInteger(at)||at<utc(publication.childDispatchEarliestUtc)||at>=utc(publication.postDispatchHardLatestUtc))
  hold("DISTINCT_POST_ORIGINAL_WINDOW");
 const expiry=validateDistinctR3BudgetContext(budget,account,receiver,at),cell=budget.day8OutcomeBudgetCell;
 if(publication.postDispatchEarliestUtc.slice(0,10)!=="2026-12-03"||publication.postDispatchHardLatestUtc.slice(0,10)!=="2026-12-03"||
   cell?.day!=="2026-12-03"||cell.category!=="OUTCOME_REST_UNIT_BUDGET"||
   !Number.isSafeInteger(cell.plannedUnits)||!Number.isSafeInteger(cell.reservedUnits)||cell.reservedUnits<0||cell.plannedUnits-cell.reservedUnits<2)
  hold("DISTINCT_POST_ORIGINAL_CATEGORY_BUDGET");
 const expiresAt=Math.min(expiry,utc(publication.postDispatchHardLatestUtc));
 if(expiresAt<=at)hold("DISTINCT_POST_GRANT_STALE");
 return {status:"DISTINCT_POST_BUDGET_RECEIVER_VERIFIED",head,packetSha256:publication.postPacketSha256,scopeSha256:sha(JSON.stringify(scope)),expiresAt};
}
export async function runConditionalPostPilotOwner(mode,head,sourceDirectory,postDirectory,ports={}){
 if(!CONDITIONAL_POST_PILOT_MODES.includes(mode))hold("PILOT_MODE");
 const runDayIndex=ports.runDayIndex===undefined?5:ports.runDayIndex;
 if(![5,8].includes(runDayIndex))hold("EXACT_CONDITIONAL_PILOT_DAY");
 const readback=mode==="READBACK_ORIGINAL_SETTLEMENTS",originalWave=ports.originalWave;
 if(originalWave!==undefined&&(originalWave!==DAY8_R3_T6||runDayIndex!==8||head!==DAY8_R3_MAIN))hold("EXACT_DISTINCT_T6_SOURCE");
 // Existing publisher and child remain independent. The distinct route
 // must additionally receive a real fresh budget/receiver grant.
 const distinct=originalWave===DAY8_R3_T6;
 if(distinct&&mode==="DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"&&typeof ports.authorizePost!=="function")hold("DISTINCT_POST_FRESH_PAID_AUTHORITY_REQUIRED");
 const c=createConditionalOwnerContext(head,postDirectory,ports,{readOnly:readback}),started=c.clock(),source=readConditionalPilotSourceIntent(head,sourceDirectory,{readOnly:readback,runDayIndex,originalWave});
 if(readback&&typeof ports.readOwnerSettlements!=="function")hold("SETTLEMENT_OWNER_READER_REQUIRED");
 if(utc(source.intent.createdAtUtc)>started)hold("FUTURE_SOURCE_INTENT");
 const initial=await c.guard(),commitment=initial.repo.get(CONDITIONAL_COMMITMENT_VARIABLE);
 if(!readback&&(initial.repo.get(CONDITIONAL_APPROVAL_VARIABLE)!=="1"||!HASH(commitment)))hold("EXACT_CONDITIONAL_COMMISSION_REQUIRED");
 const initialGuard=c.guard;c.guard=async()=>{const x=await initialGuard();
  if(!readback&&(x.repo.get(CONDITIONAL_APPROVAL_VARIABLE)!=="1"||x.repo.get(CONDITIONAL_COMMITMENT_VARIABLE)!==commitment))hold("CONDITIONAL_COMMITMENT_CHANGED");
  if(distinct&&!readback&&(x.repo.get("P6_PHASE5B_DAY8_HOSTED_PILOT_ENABLED")!=="0"||x.repo.has("P6_PHASE5B_DAY8_SAME_CALENDAR_OWNER_CLAIM")||x.repo.get("P6_PRIVATE_SOURCE_PARENT_RO_ENABLED")!=="false"||
    x.repo.get("P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA")!==head||x.repo.get("P7_EXPIRY_APPROVED_MAIN_SHA")!==head))hold("DISTINCT_POST_RETIRED_OR_RETENTION_PIN");
  return x;};
 if(distinct)await c.guard();
 const sourceSkipped=[];
 for(const q of source.queries){
  const r=validateConditionalOwnerRun(c,await c.get(ROOT+"/actions/runs/"+q.sourceRunId),q.sourceRunId,source.intent.createdAtUtc,PILOT_WORKFLOW);
  if(r.display_title!=="P5 SOURCE "+q.queryDigest||r.status!=="completed")hold("ACTUAL_TERMINAL_ORIGINAL_T6_SOURCE_RUNS");
  if(r.conclusion!=="success"){
   if(!["failure","timed_out","cancelled"].includes(r.conclusion))hold("UNKNOWN_TERMINAL_SOURCE_CONCLUSION");
   sourceSkipped.push({queryDigest:q.queryDigest,conclusion:r.conclusion});
  }
 }
 let workflowDispatches=0;const publications=[],censored=[],pending=[];
 const base={schema:"v39.phase5b.conditional-post-pilot-owner.v1",reviewedMainSha:head,runDayIndex,sourceQueryCount:4,
  maximumPaidGets:4,maximumApiUnits:8,providerCallsByOwner:0,databaseCallsByOwner:0,variableWrites:0,secretReads:0,
  paidParentEnabled:false,automaticRetry:false,scientificFamilyClosureGranted:false,sourceSkippedCount:sourceSkipped.length,
  sourceSkippedConclusions:Object.fromEntries(["failure","timed_out","cancelled"].map(s=>[s,sourceSkipped.filter(x=>x.conclusion===s).length]))};
 // A first publication pass yields to the unchanged T90 prearm. The owner
 // scheduler resumes its original nonpaid intents after T90, before POST.
 const t90=readProspectivePilotScope("T-90m",undefined,runDayIndex,originalWave===DAY8_R3_T6?DAY8_R3_T90:undefined),yieldAt=utc(t90.prearmOpensUtc)-300000;
 const publicationStop=started<utc(t90.prearmClosesUtc)?yieldAt:Infinity;
 for(const q of source.queries){
  const key=publicationKey(q.queryDigest),saved=conditionalOwnerReadJson(receiptFile(postDirectory,q.queryDigest));
  if(sourceSkipped.some(s=>s.queryDigest===q.queryDigest)){
   if(saved||conditionalOwnerReadJson(join(postDirectory,key+"-intent.json")))hold("SOURCE_CONCLUSION_CHANGED_AFTER_PUBLICATION");
   continue;
  }
  if(mode!=="PUBLISH_ORIGINAL_T6_GROUPS"&&!saved&&!conditionalOwnerReadJson(join(postDirectory,key+"-intent.json")))continue;
  const result=await runConditionalOwnerWorkflow(c,{key,inputs:{confirm:CONDITIONAL_PUBLICATION_CONFIRM,expected_main_sha:head,run_day:String(runDayIndex),source_query_sha256:q.queryDigest,pre_packet_sha256:""},
   job:"publish-one-conditional-post",steps:CONDITIONAL_PUBLICATION_STEPS,artifactName:"conditional-post-publication",artifactFile:"conditional-post-publication.json",
   // Directly observed pending publication wins over a lagging workflow
   // list. Keep this pass serial across the existing shared day append.
   allowDispatch:mode==="PUBLISH_ORIGINAL_T6_GROUPS"&&pending.length===0,waitForCompletion:false,stopAt:mode==="PUBLISH_ORIGINAL_T6_GROUPS"?publicationStop:Infinity,
   validateReceipt:(x,p)=>validateConditionalPublicationReceipt(x,p,{queryDigest:q.queryDigest,policyCommitmentSha256:readback&&HASH(x?.policyCommitmentSha256)?x.policyCommitmentSha256:commitment,scope:source.scope})});
  workflowDispatches+=result.workflowDispatches;
  if(result.status!=="PROTECTED_WORKFLOW_ARTIFACT_VERIFIED"){
   if(["WORKFLOW_ACK_UNKNOWN_NO_REPLAY","WORKFLOW_FAILED_NO_REPLAY"].includes(result.status))hold("PUBLICATION_FAILED_OR_ACK_UNKNOWN_NO_REPLAY");
   pending.push(q.queryDigest);continue;
  }
  if(saved&&JSON.stringify(saved)!==JSON.stringify(result.receipt))hold("ORIGINAL_PUBLICATION_RECEIPT_CHANGED");
  if(!saved&&mode!=="INSPECT_ORIGINAL_POSTS"&&!readback)conditionalOwnerDurableWrite(receiptFile(postDirectory,q.queryDigest),result.receipt);
  (result.receipt.status===ZERO_PUBLICATION_STATUS?censored:publications).push({queryDigest:q.queryDigest,receipt:result.receipt});
 }
 if(new Set(publications.map(x=>x.receipt.postPacketSha256)).size!==publications.length||new Set(publications.map(x=>x.receipt.routingIntentSha256)).size!==publications.length)hold("DUPLICATE_PUBLISHED_POST");
 if(mode==="PUBLISH_ORIGINAL_T6_GROUPS")return {...base,status:publications.length+censored.length+sourceSkipped.length===4?(publications.length===4?"CONDITIONAL_ORIGINAL_T6_POST_PUBLICATIONS_VERIFIED_NO_PAID_GO":"CONDITIONAL_ORIGINAL_T6_POST_SCOPES_ACCOUNTED_NO_PAID_GO"):"CONDITIONAL_ORIGINAL_T6_POST_PUBLICATION_PENDING_NO_REPLAY",
  publicationCount:publications.length,noEligibleGroupCount:censored.length,workflowDispatches,pendingPublicationCount:pending.length,nextEligibleAtUtc:publications.length?new Date(Math.min(...publications.map(x=>utc(x.receipt.childDispatchEarliestUtc)))).toISOString():null,
  dueUnsubmittedCount:0,newDispatchesNeeded:false,missedOriginalPostCount:0,allTerminal:censored.length+sourceSkipped.length===4,acknowledgedChildren:0,terminalChildren:0,verifiedConditionalGroups:0,actualDurableConditionalEvidenceVerified:false};
 let terminal=0,verified=0,acknowledged=0,denominatorReceipts=0,nativePreObservations=0,missedOriginalPostCount=0;
 let expiredAdmissionHistory;
 const next=[],due=[],operations=[],physicalCounts=Object.fromEntries(PHYSICAL_COUNTS.map(k=>[k,0]));
 const knownIds=publications.map(p=>childAck(postDirectory,p.queryDigest,head,p.receipt)?.runId).filter(x=>x!==undefined);
 if(new Set(knownIds).size!==knownIds.length)hold("DUPLICATE_POST_RUN_ID");
 for(const p of publications.sort((a,b)=>utc(a.receipt.childDispatchEarliestUtc)-utc(b.receipt.childDispatchEarliestUtc)||a.queryDigest.localeCompare(b.queryDigest))){
  const x=p.receipt,ack=childAck(postDirectory,p.queryDigest,head,x),now=c.clock(),open=utc(x.childDispatchEarliestUtc),close=utc(x.postDispatchHardLatestUtc);
  const operation={queryDigest:p.queryDigest,sourceRunId:source.queries.find(q=>q.queryDigest===p.queryDigest).sourceRunId,publicationRunId:Number(x.runId),publication:x,childRunId:ack?.runId??null,executionVerified:false};
  if(readback)operations.push(operation);
  if(!ack&&now>=close){
   // Missing local ACK alone is not evidence of no attempt. childAck
   // already holds on an intent without ACK. Independently examine the
   // exact-main workflow history before counting a missed admission.
   // Never retry the expired route or let it suppress a valid peer.
   expiredAdmissionHistory??=await conditionalOwnerRunHistory(c,CONDITIONAL_PAID_WORKFLOW);
   if(expiredAdmissionHistory.some(r=>typeof r.display_title!=="string"||!r.display_title.trim()))hold("MISSED_POST_HISTORY_TITLE_UNVERIFIED");
   if(expiredAdmissionHistory.some(r=>r.display_title==="P5 POST "+x.postPacketSha256))hold("MISSED_POST_REMOTE_ORIGINAL_WITHOUT_LOCAL_ACK_NO_REPLAY");
   await c.guard();
   missedOriginalPostCount++;
   continue;
  }
  if(readback&&!ack)continue;
  const eligible=!ack&&now>=open&&now<close;
  if(!ack&&!eligible){next.push(open);continue;}
  if(!ack&&mode==="INSPECT_ORIGINAL_POSTS"){due.push(p.queryDigest);next.push(open);continue;}
  let freshUntil=Math.min(close,started+60000);
  if(distinct&&eligible&&mode==="DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"){
   const grant=await ports.authorizePost({scope:source.scope,head,publication:x});
   if(grant?.status!=="DISTINCT_POST_BUDGET_RECEIVER_VERIFIED"||grant.head!==head||grant.packetSha256!==x.postPacketSha256||
      grant.scopeSha256!==sha(JSON.stringify(source.scope))||!Number.isSafeInteger(grant.expiresAt)||grant.expiresAt<=c.clock())hold("DISTINCT_POST_FRESH_PAID_AUTHORITY_REQUIRED");
   freshUntil=Math.min(close,grant.expiresAt,c.clock()+60000);
  }
  const result=await runConditionalOwnerWorkflow(c,{key:childKey(p.queryDigest),workflow:CONDITIONAL_PAID_WORKFLOW,inputs:conditionalPilotChildInputs(x),
   job:"exact-signed-one-v0083-future-post",steps:CONDITIONAL_EXECUTION_STEPS,artifactName:"conditional-post-execution",artifactFile:"conditional-post-execution.json",
   allowDispatch:mode==="DISPATCH_AND_OBSERVE_ORIGINAL_POSTS",waitForCompletion:false,allowedActiveRunIds:knownIds,forbiddenPriorTitle:"P5 POST "+x.postPacketSha256,
   notBefore:open,freshUntil,validateReceipt:(v,proof)=>validateConditionalExecutionReceipt(v,proof,x)});
  workflowDispatches+=result.workflowDispatches;
  if(result.status==="PROTECTED_WORKFLOW_ARTIFACT_VERIFIED"){
   operation.executionVerified=true;operation.executionObservedAtUtc=result.receipt.observedAtUtc;acknowledged++;terminal++;verified++;
   const fields=result.receipt.physicalFieldObservability;
   for(const k of PHYSICAL_COUNTS){physicalCounts[k]+=fields[k];if(!Number.isSafeInteger(physicalCounts[k]))hold("REPORTED_FIELD_COUNT_BOUND");}
   if(fields.schema===PHYSICAL_V2){denominatorReceipts++;nativePreObservations+=fields.retainedNativePreHorizonObservations;if(!Number.isSafeInteger(nativePreObservations))hold("REPORTED_FIELD_COUNT_BOUND");}
  }
  else if(result.status==="WORKFLOW_PENDING_NO_REPLAY"){acknowledged++;if(!knownIds.includes(result.runId))knownIds.push(result.runId);}
  else if(["WORKFLOW_WAIT_NO_DISPATCH","OTHER_PROTECTED_WORKFLOW_ACTIVE_NO_DISPATCH","WORKFLOW_UNSUBMITTED_NO_DISPATCH"].includes(result.status)){due.push(p.queryDigest);next.push(open);}
  else if(result.status==="WORKFLOW_FAILED_NO_REPLAY"&&["failure","timed_out","cancelled"].includes(result.conclusion)){
   // A terminal, identity-bound failure is not an unknown ACK. Stop new
   // admission immediately; only the independent reader may observe peers.
   if(!readback)hold("POST_CHILD_TERMINAL_NON_SUCCESS_NO_REPLAY");
   acknowledged++;terminal++;
  }
  else hold("POST_CHILD_FAILED_OR_ACK_UNKNOWN_NO_REPLAY");
 }
 const allTerminal=sourceSkipped.length+censored.length+terminal+missedOriginalPostCount===4;
 // Historical v1 receipts remain valid evidence for their original fields.
 // Their absent denominator is unknown, never zero or conditional coverage.
 const completeDenominator=verified>0&&denominatorReceipts===verified;
 const physicalFieldObservability={schema:"v39.phase5b.same-original-physical-field-observability-summary.v1",status:"REPORTED_FIELDS_UNVERIFIED_PHYSICAL_LABEL",...physicalCounts,
  verifiedExecutionReceipts:verified,receiptsWithNativePreDenominator:denominatorReceipts,
  preMatchScope:completeDenominator?NATIVE_PRE_SCOPE:"NOT_ESTABLISHED_FOR_ALL_VERIFIED_EXECUTION_RECEIPTS",
  retainedNativePreHorizonObservations:completeDenominator?nativePreObservations:null,
  conditionalPreCoverageAssessed:false,fullStudyDenominatorCertified:false};
 if(readback){
  const settlementReadback=await ports.readOwnerSettlements({head,scope:source.scope,operations});await c.guard();
  return {...base,status:"READONLY_ACTUAL_ORIGINAL_POST_SETTLEMENTS",independentOwnerReadback:true,databaseReadOnly:true,databaseCallsByOwner:settlementReadback.databaseCallsByOwner??null,
   publicationCount:publications.length,noEligibleGroupCount:censored.length,pendingPublicationCount:pending.length,workflowDispatches:0,
   acknowledgedChildren:acknowledged,terminalChildren:terminal,missedOriginalPostCount,allTerminal,verifiedConditionalGroups:verified,settlementReadback,
   actualDurableConditionalEvidenceVerified:settlementReadback.actualDurableConditionalEvidenceVerified,actualPhysicalEventCertified:false,
   physicalFieldObservability,
   independentOwnerDatabaseReadbackRequired:false,sourceMappingPersisted:false,phase6PaidGo:false,observedAtUtc:new Date(c.clock()).toISOString()};
 }
 return {...base,status:allTerminal?(missedOriginalPostCount?"CONDITIONAL_POST_PILOT_TERMINAL_WITH_MISSED_WINDOWS_NO_BACKFILL":"CONDITIONAL_POST_PILOT_TERMINAL_EXECUTIONS_OBSERVED"):acknowledged>0?"CONDITIONAL_POST_PILOT_ACKNOWLEDGED_OBSERVATION_PENDING":"CONDITIONAL_POST_PILOT_WAIT_ORIGINAL_WINDOW",
  publicationCount:publications.length,noEligibleGroupCount:censored.length,pendingPublicationCount:pending.length,workflowDispatches,dueUnsubmittedCount:due.length,newDispatchesNeeded:due.length>0,
  nextEligibleAtUtc:next.length?new Date(Math.min(...next)).toISOString():null,allTerminal,acknowledgedChildren:acknowledged,terminalChildren:terminal,missedOriginalPostCount,
  verifiedConditionalGroups:verified,actualDurableConditionalEvidenceVerified:verified>0,actualPhysicalEventCertified:false,
  physicalFieldObservability,
  independentOwnerDatabaseReadbackRequired:true,observedAtUtc:new Date(c.clock()).toISOString()};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{if(process.argv.length!==6)hold("PILOT_ARGUMENTS");
  // Same explicit selector as the exact-plan SOURCE helper. It never
  // changes the default Day5 continuation or supplies paid authorization.
  const runDayIndex=Number(process.env.P5B_PROSPECTIVE_PILOT_DAY??"5");
  if(![5,8].includes(runDayIndex))hold("EXACT_CONDITIONAL_PILOT_DAY");
  const ports={gh:conditionalOwnerGh(),runDayIndex,originalWave:process.env.P5B_PROSPECTIVE_TEST_WAVE||undefined};
  if(ports.originalWave===DAY8_R3_T6&&process.argv[2]==="DISPATCH_AND_OBSERVE_ORIGINAL_POSTS"){
   if(process.env.P5B_DISTINCT_TEST_OWNER_CONFIRM!=="OWNER_APPROVED_DAY8_T6_R3_MAX_4_ORIGINAL_POSTS_MAX_8_UNITS_NO_REPLAY")hold("DISTINCT_POST_EXPLICIT_OWNER_CONFIRM");
   ports.authorizePost=async({scope,head,publication})=>{
    const {budget,account,receiver,now}=await readDistinctR3ActualBudget(process.env);
    return validateDistinctR3PostGrant(scope,head,publication,budget,account,receiver,now);
   };
  }
  if(process.argv[2]==="READBACK_ORIGINAL_SETTLEMENTS"){
   const env=ports.originalWave===DAY8_R3_T6?(await import("./v39_phase5b_production_completion_986_owner.mjs")).completionChildEnvironment("DB_AND_GH",process.env):process.env;
   const connectionString=prospectivePilotProductionDatabaseUrl(env),{Client}=createRequire(resolve(process.cwd(),"package.json"))("pg");
   ports.readOwnerSettlements=async scope=>{const client=new Client({connectionString,connectionTimeoutMillis:8000,application_name:"phase5b_conditional_post_owner_readonly"});
    try{await client.connect();return await readConditionalPilotOwnerSettlements(client,scope);}finally{await client.end();}};
  }
  const out=await runConditionalPostPilotOwner(...process.argv.slice(2),ports);console.log(JSON.stringify(out));}
 catch(e){console.error(/^HOLD_P5B_CONDITIONAL_POST_OWNER_[A-Z0-9_]+$/.test(e?.message??"")?e.message:"HOLD_P5B_CONDITIONAL_POST_OWNER_REDACTED_NO_REPLAY");process.exitCode=2;}
}
