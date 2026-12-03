/** Conditional schedule revision is a separate derived target. Reuse the
 * existing immutable bundle store, opaque PRE row/group IDs, restricted
 * writer/readback actors and research expiry. No source mapping is stored. */
import {createHash} from "node:crypto";
import type {Pool} from "pg";
import {createPhase7DerivedReleasePacket,serializePhase7DerivedReleasePacket,type Phase7DerivedReleasePacket} from "./phase6DerivedTrainingReleasePacket_v39";
import type {Phase7DerivedReleaseContract} from "./phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ReviewedTransformationProfile} from "./phase7ReviewedSourceTransformation_v39";
import {P7_NO_VERIFIED_LABEL,type Phase7StoredPreFragment} from "./phase7FinalGroupAssembly_v39";
import {hashPhase7DurableCandidate as hash,serializePhase7DurableCandidate,assertPhase7DerivedStorageActor} from "./phase7DurableDerivedBundleCandidate_v39";
import {readPhase7ConditionalT6ScopedGroup} from "./phase7PostScopedGroup_v39";
import type {P6ConditionalPostReviewEnvelope} from "./phase6ConditionalScheduleReceiptProducer_v39";
import {readP6ConditionalSchedulePolicy,verifyP6ConditionalCommittedSchedulePair,conditionalScheduleReceiptSha256,conditionalScheduleClock,type P6ConditionalScheduleReceiptTrust,type P6ConditionalSchedulePolicy} from "./phase6ConditionalScheduleReceipts_v39";
import {decideP5LaterPreEvidencePath,type P5LaterPreEvidenceChoice} from "./phase5StandaloneLaterPreWithoutT24Decision_v39";
import {requireP6StandaloneT6ReceiptPair,readP6StandaloneT6SchedulePolicy,standaloneT6ReceiptSha256,type P6StandaloneT6ReceiptResult,type P6StandaloneT6ScheduleReceiptTrust} from "./phase6StandaloneT6ScheduleReceipts_v39";
import {readP6CommittedPostOutcomeObservability,requireP6CommittedPostOutcomeObservability,type P6PostCommittedScope,type P6PostPreservationAnchor} from "./phase6ActualPostOutcomeObservability_v39";
import {requireP6StandaloneT6ActualPostIssue,type P6StandaloneT6ActualPostIssue} from "./phase6StandaloneT6PostReceiptProducer_v39";
const TABLE="phase7_private.derived_release_bundle_v39",H=/^[a-f0-9]{64}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const at=conditionalScheduleClock,sha=(v:string|Buffer)=>createHash("sha256").update(v).digest("hex");
const hold=(s:string):never=>{throw Error("HOLD_P7_CONDITIONAL_SETTLEMENT_"+s)};
const exact=(v:unknown,ks:readonly string[])=>!!v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).sort().join("|")===ks.slice().sort().join("|");
type PacketRow=Phase7DerivedReleasePacket["rows"][number];
export type P7ConditionalScheduleBundle={
 schema:"v39.phase7.conditional-schedule-derived-bundle.v1";packet:Phase7DerivedReleasePacket;
 paired:{schema:"v39.phase7.paired-derived-association-reviewed.v1";packetSha256:string;reviewEvidenceSha256:string;
  groups:readonly {groupId:string;split:PacketRow["split"];rows:readonly {horizon:PacketRow["horizon"];releaseRowId:string}[]}[];
  sourceMappingPersisted:false;approvedForUse:true};
 conditional:{schema:"v39.phase7.conditional-schedule-target.v1";policySha256:string;derivedPacketSha256:string;
  targetName:"provider_schedule_revision_abs_ge_15_min";primaryHorizon:"T-6h";assessment:"FIRST_T_PLUS_2H";
  physicalGateOutCertified:false;rows:readonly {releaseRowId:string;value:0|1;censoring:"observed"}[]};
};
/** This validator is also used by the retained-coverage reader; a conditional
 * observation cannot contribute to continuous physical outcome counts. */
export function validateP7ConditionalScheduleBundle(contract:Phase7DerivedReleaseContract,b:P7ConditionalScheduleBundle){
 if(!exact(b,["schema","packet","paired","conditional"])||b.schema!=="v39.phase7.conditional-schedule-derived-bundle.v1")hold("BUNDLE_SHAPE");
 const packetBytes=serializePhase7DerivedReleasePacket(contract,b.packet),p=b.paired,c=b.conditional;
 if(!UUID.test(b.packet.packetId)||b.packet.rows.length<2||b.packet.rows.length>3||!b.packet.rows.some(r=>r.horizon==="T-24h")||
  !exact(p,["schema","packetSha256","reviewEvidenceSha256","groups","sourceMappingPersisted","approvedForUse"])||p.schema!=="v39.phase7.paired-derived-association-reviewed.v1"||
  p.packetSha256!==sha(packetBytes)||!H.test(p.reviewEvidenceSha256)||p.sourceMappingPersisted!==false||p.approvedForUse!==true||p.groups.length!==1||
  !exact(p.groups[0],["groupId","split","rows"])||p.groups[0].groupId!==b.packet.packetId||p.groups[0].rows.length!==b.packet.rows.length||
  new Set(b.packet.rows.map(r=>r.horizon)).size!==b.packet.rows.length||new Set(b.packet.rows.map(r=>r.releaseRowId)).size!==b.packet.rows.length)hold("GROUP_BINDING");
 const first=b.packet.rows[0];
 for(const r of b.packet.rows){
  if(r.split!==first.split||r.cohortBucket!==first.cohortBucket||p.groups[0].split!==r.split||r.censoring!=="censored"||
   (r.qualityFlags&P7_NO_VERIFIED_LABEL)===0||Object.values(r.labelBuckets).some(v=>v!==null)||
   p.groups[0].rows.filter(x=>exact(x,["horizon","releaseRowId"])&&x.horizon===r.horizon&&x.releaseRowId===r.releaseRowId).length!==1)hold("NO_PHYSICAL_LABEL_OR_CHANGED_GROUP");
 }
 const t6=b.packet.rows.filter(r=>r.horizon==="T-6h");
 if(!exact(c,["schema","policySha256","derivedPacketSha256","targetName","primaryHorizon","assessment","physicalGateOutCertified","rows"])||
  c.schema!=="v39.phase7.conditional-schedule-target.v1"||!H.test(c.policySha256)||c.derivedPacketSha256!==sha(packetBytes)||
  c.targetName!=="provider_schedule_revision_abs_ge_15_min"||c.primaryHorizon!=="T-6h"||c.assessment!=="FIRST_T_PLUS_2H"||c.physicalGateOutCertified!==false||
  !Array.isArray(c.rows)||c.rows.length!==1||t6.length!==1||!exact(c.rows[0],["releaseRowId","value","censoring"])||
  c.rows[0].releaseRowId!==t6[0].releaseRowId||c.rows[0].censoring!=="observed"||![0,1].includes(c.rows[0].value)||typeof c.rows[0].value!=="number")hold("CONDITIONAL_TARGET_BINDING");
 const bytes=serializePhase7DurableCandidate(b);
 if(Buffer.byteLength(bytes)>196608)hold("BOUNDED_DERIVED_BYTES");
 return {bytes,bundleSha256:sha(bytes),packetId:b.packet.packetId,rowCount:b.packet.rows.length,researchExpiryUtc:contract.researchExpiryUtc};
}
function assemble(p:P6ConditionalSchedulePolicy,policySha256:string,contract:Phase7DerivedReleaseContract,fragments:readonly Phase7StoredPreFragment[],value:0|1):P7ConditionalScheduleBundle{
 if(fragments.length<1||fragments.length>3||fragments.some(f=>f.groupId!==fragments[0].groupId||f.contractSha256!==p.contractSha256||f.profileSha256!==p.profileSha256||
  f.packet.rows.length!==1||sha(serializePhase7DerivedReleasePacket(contract,f.packet))!==f.packetSha256||f.packet.rows[0].censoring!=="not_due"||Object.values(f.packet.rows[0].labelBuckets).some(v=>v!==null)))hold("ORIGINAL_FRAGMENT_BINDING");
 const hs=["T-24h","T-6h","T-90m"];
 const rows=fragments.map(f=>({...f.packet.rows[0],censoring:"censored" as const,qualityFlags:f.packet.rows[0].qualityFlags|P7_NO_VERIFIED_LABEL})).sort((a,b)=>hs.indexOf(a.horizon)-hs.indexOf(b.horizon));
 const packet=createPhase7DerivedReleasePacket(contract,rows,fragments[0].groupId as `${string}-${string}-${string}-${string}-${string}`),packetSha256=sha(serializePhase7DerivedReleasePacket(contract,packet));
 const t6=rows.find(r=>r.horizon==="T-6h");if(!t6||!rows.some(r=>r.horizon==="T-24h"))return hold("ACTUAL_T24_AND_T6_REQUIRED");
 return {schema:"v39.phase7.conditional-schedule-derived-bundle.v1",packet,
  paired:{schema:"v39.phase7.paired-derived-association-reviewed.v1",packetSha256,reviewEvidenceSha256:p.associationReviewSha256,
   groups:[{groupId:packet.packetId,split:t6.split,rows:rows.map(r=>({horizon:r.horizon,releaseRowId:r.releaseRowId}))}],sourceMappingPersisted:false,approvedForUse:true},
  conditional:{schema:"v39.phase7.conditional-schedule-target.v1",policySha256,derivedPacketSha256:packetSha256,targetName:"provider_schedule_revision_abs_ge_15_min",
   primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",physicalGateOutCertified:false,rows:[{releaseRowId:t6.releaseRowId,value,censoring:"observed"}]}};
}

/** S012: construct the prospective independent T6 PRE-derived DRAFT using an
 * existing original, durable one-row fragment; T24 is not a prerequisite.
 * This is NOT an authenticated POST receipt, observed label, settlement,
 * storage approval, V0116 upgrade, or substitute for the witnessed path.
 * The independent private reviewer and future distinct signer/SQL path must
 * authenticate the claims before any admission or derived write. */
export function prepareP7StandaloneT6ConditionalPreDraft(
 contract:Phase7DerivedReleaseContract,fragment:Phase7StoredPreFragment,
 scope:{review:P5LaterPreEvidenceChoice;independentlyApprovedProtocolSha256:string;expectedProfileSha256:string}
){
 if(!scope||!scope.review||scope.review.horizon!=="T-6h"||
  decideP5LaterPreEvidencePath(scope.review,scope.independentlyApprovedProtocolSha256)!=="STANDALONE_ASOF_LATER_MISSING_T24")
  hold("STANDALONE_T6_REVIEW_REQUIRED");
 if(!UUID.test(fragment?.groupId??"")||!H.test(scope.expectedProfileSha256)||
  fragment.contractSha256!==hash(contract)||fragment.profileSha256!==scope.expectedProfileSha256||
  fragment.packet?.rows?.length!==1||!contract.allowedHorizons.includes("T-6h")||
  sha(serializePhase7DerivedReleasePacket(contract,fragment.packet))!==fragment.packetSha256)
  hold("STANDALONE_ORIGINAL_FRAGMENT_BINDING");
 const r=fragment.packet.rows[0];
 if(r.horizon!=="T-6h"||r.censoring!=="not_due"||
  (r.qualityFlags&P7_NO_VERIFIED_LABEL)!==0||
  Object.values(r.labelBuckets).some(v=>v!==null))
  hold("STANDALONE_T6_ORIGINAL_PRE_ONLY");
 // The PRE row ID, features, cohort, missingness and split remain immutable;
 // physical labels cannot appear in this separate conditional draft.
 const prepared={...r,featureBuckets:{...r.featureBuckets},labelBuckets:{...r.labelBuckets},missingness:{...r.missingness},
  censoring:"censored" as const,qualityFlags:r.qualityFlags|P7_NO_VERIFIED_LABEL};
 const packet=createPhase7DerivedReleasePacket(contract,[prepared],fragment.groupId as `${string}-${string}-${string}-${string}-${string}`),packetSha256=sha(serializePhase7DerivedReleasePacket(contract,packet));
 // The draft is not admitting, but its reviewed hash must not drift in memory.
 // Packet creation freezes only the wrapper; freeze the copied row/maps and
 // the structural row array before exposing this prospective draft.
 Object.freeze(prepared.featureBuckets);Object.freeze(prepared.labelBuckets);Object.freeze(prepared.missingness);
 Object.freeze(prepared);Object.freeze(packet.rows);
 return Object.freeze({
  schema:"v39.phase7.prospective-standalone-t6-conditional-pre-draft.v1" as const,
  packet,
  standalone:Object.freeze({schema:"v39.phase7.standalone-t6-pre-association-draft.v1" as const,packetSha256,
   reviewedProtocolSha256:scope.independentlyApprovedProtocolSha256,
   primaryHorizon:"T-6h" as const,releaseRowId:prepared.releaseRowId,
   missingT24Class:"HONEST_T24_UNOBSERVED_NOT_BACKFILLED" as const,approvedForUse:false as const}),
  conditional:Object.freeze({schema:"v39.phase7.standalone-t6-post-pending.v1" as const,
   targetName:"provider_schedule_revision_abs_ge_15_min" as const,
   assessment:"FIRST_T_PLUS_2H" as const,primaryHorizon:"T-6h" as const,
   releaseRowId:prepared.releaseRowId,value:null,
   postReceiptAuthenticatedHere:false as const,physicalGateOutCertified:false as const}),
  sourceMappingPersisted:false as const,actualPreAndMissingT24CustodyAuthenticatedHere:false as const,
  databaseWrites:0 as const,providerCalls:0 as const,
  approvedForDurableStorage:false as const,settlementAuthorized:false as const
 });
}

/** Compatibility envelope for the existing V0116 conditional-bundle row.
 * `paired` contains the signed PRE/POST association for one T6 estimand; it
 * does not assert a cross-horizon T24/T6 pair. */
export type P7StandaloneT6ConditionalBundle={
 schema:"v39.phase7.conditional-schedule-derived-bundle.v1";packet:Phase7DerivedReleasePacket;
 paired:{schema:"v39.phase7.standalone-t6-receipt-pair-association.v1";packetSha256:string;reviewEvidenceSha256:string;
  preReceiptSha256:string;postReceiptSha256:string;preCommitReceiptSha256:string;committedPostScopeSha256:string;
  sourceFreezeReviewSha256:string;missingT24ReviewSha256:string;sourceMappingPersisted:false;approvedForUse:true};
 conditional:{schema:"v39.phase7.conditional-schedule-target.v1";policySha256:string;derivedPacketSha256:string;
  targetName:"provider_schedule_revision_abs_ge_15_min";primaryHorizon:"T-6h";assessment:"FIRST_T_PLUS_2H";
  physicalGateOutCertified:false;rows:readonly {releaseRowId:string;value:0|1;censoring:"observed"}[]};
};

/** Assemble one observed, signed standalone T6 outcome into the existing
 * conditional-bundle storage shape. This function only verifies bytes and
 * prepares an immutable in-memory candidate; it performs no source read,
 * provider call, durable write, or training publication. */
export function prepareP7StandaloneT6ConditionalBundle(input:{trust:P6StandaloneT6ScheduleReceiptTrust;result:P6StandaloneT6ReceiptResult;
 contract:Phase7DerivedReleaseContract;fragment:Phase7StoredPreFragment;preAnchor:P6PostPreservationAnchor;fragments:readonly Phase7StoredPreFragment[]}){
 requireP6StandaloneT6ReceiptPair(input.result);
 const p=readP6StandaloneT6SchedulePolicy(input.trust.policyBytes,input.trust.expectedPolicySha256),pre=input.result.privatePreReceipt,
  post=input.result.privatePostReceipt,commit=input.result.privateCommit,reviews=input.result.privateIndependentReviews;
 if(pre.policySha256!==input.trust.expectedPolicySha256||hash(input.contract)!==p.contractSha256||
  input.contract.researchExpiryUtc!==p.researchExpiryUtc||input.fragment.contractSha256!==p.contractSha256||input.fragment.profileSha256!==p.profileSha256)
  hold("STANDALONE_T6_POLICY_BINDING");
 if(input.fragments.length!==1||hash(input.fragments)!==post.fragmentsSha256||hash(input.preAnchor)!==post.preAnchorSha256||hash(input.fragments[0])!==hash(input.fragment))
  hold("STANDALONE_T6_SIGNED_CUSTODY_DIGESTS");
 if(pre.t6OriginalPacketSha256!==sha(serializePhase7DerivedReleasePacket(input.contract,input.fragment.packet)))
  hold("STANDALONE_T6_ORIGINAL_PACKET_BINDING");
 if(input.preAnchor.flightInstanceId!==pre.observation.serviceKey||input.preAnchor.horizon!=="T-6h"||
  input.preAnchor.selectedNativeTUtc!==pre.observation.firstScheduledDepartureUtc||input.preAnchor.preIssuedAtUtc!==commit.issuedAtUtc||
  input.preAnchor.sourceResponseSha256!==pre.observation.sourceResponseSha256||input.preAnchor.originalSourceAvailableAtUtc!==pre.observation.sourceAvailableUtc||
  input.preAnchor.ambiguousIdentity!==false)hold("STANDALONE_T6_PRE_ANCHOR_BINDING");
 const r=input.fragment.packet.rows[0];
 if(input.fragment.packet.rows.length!==1||r.horizon!=="T-6h"||r.censoring!=="not_due"||(r.qualityFlags&P7_NO_VERIFIED_LABEL)!==0||
  Object.values(r.labelBuckets).some(v=>v!==null)||input.result.missingT24Class!=="HONEST_T24_UNOBSERVED_NOT_BACKFILLED"||
  input.result.conditionalTierOnly!==true||input.result.trainingPublicationAuthorized!==false||input.result.physicalGateOutCertified!==false)
  hold("STANDALONE_T6_PRE_FRAGMENT_OR_TIER");
 const prepared={...r,featureBuckets:{...r.featureBuckets},labelBuckets:{...r.labelBuckets},missingness:{...r.missingness},
  censoring:"censored" as const,qualityFlags:r.qualityFlags|P7_NO_VERIFIED_LABEL};
 const packet=createPhase7DerivedReleasePacket(input.contract,[prepared],input.fragment.groupId as `${string}-${string}-${string}-${string}-${string}`),
  packetSha256=sha(serializePhase7DerivedReleasePacket(input.contract,packet)),preReceiptSha256=standaloneT6ReceiptSha256(input.result.privatePreWire),
  postReceiptSha256=standaloneT6ReceiptSha256(input.result.privatePostWire),outcome=input.result.privatePrimaryBinaryOutcome;
 if(outcome!==0&&outcome!==1)hold("STANDALONE_T6_OUTCOME_NOT_BINARY");
 const reviewEvidenceSha256=hash({schema:"v39.phase7.standalone-t6-review-evidence.v1",policySha256:input.trust.expectedPolicySha256,
  preReceiptSha256,postReceiptSha256,preCommitReceiptSha256:commit.receiptSha256,committedPostScopeSha256:post.committedPostScopeSha256,
  preAnchorSha256:post.preAnchorSha256,fragmentsSha256:post.fragmentsSha256,sourceFreeze:reviews.sourceFreezeWire,missingT24:reviews.missingT24Wire});
 const bundle:P7StandaloneT6ConditionalBundle=Object.freeze({schema:"v39.phase7.conditional-schedule-derived-bundle.v1",packet,
  paired:Object.freeze({schema:"v39.phase7.standalone-t6-receipt-pair-association.v1",packetSha256,reviewEvidenceSha256,
   preReceiptSha256,postReceiptSha256,preCommitReceiptSha256:commit.receiptSha256,committedPostScopeSha256:post.committedPostScopeSha256,
   sourceFreezeReviewSha256:pre.sourceFreezeReviewSha256,missingT24ReviewSha256:pre.missingT24ReviewSha256,sourceMappingPersisted:false as const,approvedForUse:true as const}),
  conditional:Object.freeze({schema:"v39.phase7.conditional-schedule-target.v1",policySha256:input.trust.expectedPolicySha256,derivedPacketSha256:packetSha256,
   targetName:"provider_schedule_revision_abs_ge_15_min",primaryHorizon:"T-6h",assessment:"FIRST_T_PLUS_2H",physicalGateOutCertified:false,
   rows:Object.freeze([{releaseRowId:prepared.releaseRowId,value:outcome,censoring:"observed" as const}])})});
 Object.freeze(prepared.featureBuckets);Object.freeze(prepared.labelBuckets);Object.freeze(prepared.missingness);Object.freeze(prepared);Object.freeze(packet.rows);
 const bytes=serializePhase7DurableCandidate(bundle);
 if(Buffer.byteLength(bytes)>196608)hold("BOUNDED_DERIVED_BYTES");
 return Object.freeze({status:"P7_STANDALONE_T6_SIGNED_CONDITIONAL_BUNDLE_PREPARED_NOT_STORED" as const,bundle,bytes,bundleSha256:sha(bytes),packetId:packet.packetId,
  rowCount:packet.rows.length,researchExpiryUtc:p.researchExpiryUtc,providerCalls:0 as const,databaseWrites:0 as const,
  sourceMappingPersisted:false as const,trainingPublicationAuthorized:false as const,physicalGateOutCertified:false as const});
}

/** Exact validator for the standalone T6 envelope, kept separate from the
 * witnessed multi-horizon paired bundle validator. */
export function validateP7StandaloneT6ConditionalBundle(contract:Phase7DerivedReleaseContract,b:P7StandaloneT6ConditionalBundle){
 if(!exact(b,["schema","packet","paired","conditional"])||b.schema!=="v39.phase7.conditional-schedule-derived-bundle.v1")hold("STANDALONE_BUNDLE_SHAPE");
 const packetBytes=serializePhase7DerivedReleasePacket(contract,b.packet),p=b.paired,c=b.conditional,r=b.packet.rows[0];
 if(b.packet.rows.length!==1||r.horizon!=="T-6h"||r.censoring!=="censored"||(r.qualityFlags&P7_NO_VERIFIED_LABEL)===0||
  Object.values(r.labelBuckets).some(v=>v!==null)||!exact(p,["schema","packetSha256","reviewEvidenceSha256","preReceiptSha256","postReceiptSha256","preCommitReceiptSha256","committedPostScopeSha256","sourceFreezeReviewSha256","missingT24ReviewSha256","sourceMappingPersisted","approvedForUse"])||
  p.schema!=="v39.phase7.standalone-t6-receipt-pair-association.v1"||p.packetSha256!==sha(packetBytes)||
  ![p.reviewEvidenceSha256,p.preReceiptSha256,p.postReceiptSha256,p.preCommitReceiptSha256,p.committedPostScopeSha256,p.sourceFreezeReviewSha256,p.missingT24ReviewSha256].every(v=>H.test(v))||
  p.sourceMappingPersisted!==false||p.approvedForUse!==true||
  !exact(c,["schema","policySha256","derivedPacketSha256","targetName","primaryHorizon","assessment","physicalGateOutCertified","rows"])||
  c.schema!=="v39.phase7.conditional-schedule-target.v1"||!H.test(c.policySha256)||c.derivedPacketSha256!==sha(packetBytes)||
  c.targetName!=="provider_schedule_revision_abs_ge_15_min"||c.primaryHorizon!=="T-6h"||c.assessment!=="FIRST_T_PLUS_2H"||c.physicalGateOutCertified!==false||
  !Array.isArray(c.rows)||c.rows.length!==1||!exact(c.rows[0],["releaseRowId","value","censoring"])||
  c.rows[0].releaseRowId!==r.releaseRowId||c.rows[0].censoring!=="observed"||typeof c.rows[0].value!=="number"||![0,1].includes(c.rows[0].value))
  hold("STANDALONE_CONDITIONAL_BINDING");
 const bytes=serializePhase7DurableCandidate(b);if(Buffer.byteLength(bytes)>196608)hold("BOUNDED_DERIVED_BYTES");
 return {bytes,bundleSha256:sha(bytes),packetId:b.packet.packetId,rowCount:1,researchExpiryUtc:contract.researchExpiryUtc};
}
type ActualIssue=P6ConditionalPostReviewEnvelope;
type Stored=ReturnType<typeof validateP7ConditionalScheduleBundle>&{approvalSha256:string};
async function readExact(reader:Pick<Pool,"connect">,v:Stored,absent:boolean){
 const c=await reader.connect();let rollback=false,discard=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");await c.query("SET LOCAL statement_timeout='12000ms'");
  await assertPhase7DerivedStorageActor(c,"phase7_bundle_reader_prod20261120",true,v.researchExpiryUtc);
  const q=await c.query("SELECT bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes FROM "+TABLE+" WHERE packet_id=$1",[v.packetId]);
  let result:"EXACT"|"ABSENT";
  if(q.rowCount===0&&absent)result="ABSENT";
  else if(q.rowCount===1&&q.rows.length===1&&q.rows[0].bundle_sha256===v.bundleSha256&&q.rows[0].approval_sha256===v.approvalSha256&&q.rows[0].row_count===v.rowCount&&
   new Date(q.rows[0].research_expiry_utc).toISOString()===v.researchExpiryUtc&&Buffer.isBuffer(q.rows[0].payload_bytes)&&q.rows[0].payload_bytes.equals(Buffer.from(v.bytes)))result="EXACT";
  else return hold("INDEPENDENT_READBACK_CONFLICT");
  const completed=await assertPhase7DerivedStorageActor(c,"phase7_bundle_reader_prod20261120",true,v.researchExpiryUtc);
  rollback=true;try{await c.query("ROLLBACK")}catch{discard=true;hold("ROLLBACK_UNACKNOWLEDGED")}
  return {state:result,observedAtUtc:completed.toISOString()};
 }finally{try{if(!rollback){try{await c.query("ROLLBACK")}catch{discard=true;hold("ROLLBACK_UNACKNOWLEDGED")}}}finally{c.release(discard)}}
}
/** Actual producer-to-commit path. Ambiguous COMMIT receives one independent
 * readback; an absent/unreadable/conflicting result never retries INSERT. */
export async function settleP7ActualConditionalSchedule(input:{trust:P6ConditionalScheduleReceiptTrust;issued:ActualIssue;committedPost:P6PostCommittedScope;
 contract:Phase7DerivedReleaseContract;profile:Phase7ReviewedTransformationProfile;scopedReader:Pick<Pool,"connect">;bundleWriter:Pick<Pool,"connect">;bundleReader:Pick<Pool,"connect">}){
 const {issued:i}=input;
 if(!exact(i,["preWire","postWire","commit","anchor","fragments","witness","taskPacketSha256","observedDbClockUtc"]))hold("EXACT_PRIVATE_REVIEW");
 const p=readP6ConditionalSchedulePolicy(input.trust.policyBytes,input.trust.expectedPolicySha256);
 if(new Set([input.scopedReader,input.bundleWriter,input.bundleReader]).size!==3||hash(input.contract)!==p.contractSha256||hash(input.profile)!==p.profileSha256||input.contract.researchExpiryUtc!==p.researchExpiryUtc)hold("DISTINCT_PROTECTED_ACTORS");
 const pre=JSON.parse(Buffer.from(i.preWire.bodyBase64,"base64").toString("utf8")),post=JSON.parse(Buffer.from(i.postWire.bodyBase64,"base64").toString("utf8"));
 const group=await readPhase7ConditionalT6ScopedGroup(input.scopedReader,"phase7_post_scoped_prod20261120",input.contract,input.profile,i.anchor,p.pairPolicy.protocolSha256,
  // The actual issuer's group proof is already bound to the signed PRE
  // packet; include it in the sealed result rather than trusting a caller.
  i.taskPacketSha256,"SETTLEMENT_AFTER_FROZEN_W");
 if(hash(group.fragments)!==hash(i.fragments)||group.conditionalTaskProof.postCommitReceiptSha256!==i.commit.receiptSha256)hold("FINAL_GROUP_CHANGED");
 const measured=verifyP6ConditionalCommittedSchedulePair(input.trust,i.preWire,i.postWire,i.commit,hash(input.committedPost),group.observedAtUtc,i.witness);
 const signed=measured.privateSignedPostReceipt;
 if(signed.prePacketSha256!==i.taskPacketSha256||signed.preAnchorSha256!==hash(i.anchor)||signed.fragmentsSha256!==hash(i.fragments)||signed.witnessSha256!==hash(i.witness)||signed.observation.reviewedAtUtc!==i.observedDbClockUtc)hold("SIGNED_PRIVATE_ENVELOPE_DRIFT");
 const value="primaryBinaryOutcome" in measured.privateCandidate?measured.privateCandidate.primaryBinaryOutcome:null;
 if(value!==0&&value!==1)return hold("NO_OBSERVED_CONDITIONAL_TARGET");
 const bundle=assemble(p,input.trust.expectedPolicySha256,input.contract,group.fragments,value),validated=validateP7ConditionalScheduleBundle(input.contract,bundle);
 // Stable across an exact read-only retry. This digest is not a new source
 // identifier or a replacement review clock; original signed bytes remain
 // transient and expire with source custody.
 const approvalSha256=hash({schema:"v39.phase7.conditional-settlement-approval.v1",policySha256:input.trust.expectedPolicySha256,
  preReviewSha256:conditionalScheduleReceiptSha256(i.preWire),preCommitReceiptSha256:i.commit.receiptSha256,committedPostSha256:hash(input.committedPost),
  bundleSha256:validated.bundleSha256,sourceParityReviewSha256:p.sourceParityReviewSha256,reconstructionReviewSha256:p.reconstructionReviewSha256,
  associationReviewSha256:p.associationReviewSha256,conditionalEndpointReviewSha256:p.conditionalEndpointReviewSha256});
 const v={...validated,approvalSha256};
 let insertAttempts=0,insertSucceeded=false,commit=false,ack=false;
 const result=(reused:boolean,observedAtUtc:string)=>({status:reused?"CONDITIONAL_DERIVED_BUNDLE_EXACT_READBACK_NO_REPLAY":"CONDITIONAL_DERIVED_BUNDLE_DURABLE_INDEPENDENT_READBACK",
  observedAtUtc,retainedRows:v.rowCount,conditionalObserved:1,physicalObserved:0,sourceMappingPersisted:false,providerCalls:0,
  databaseWrites:insertSucceeded&&commit?1:0,insertAttempts,commitAcknowledged:ack,independentlyReadBack:true});
 const prior=await readExact(input.bundleReader,v,true);if(prior.state==="EXACT")return result(true,prior.observedAtUtc);
 const expiry=new Date(Math.min(at(pre.observation.sourceExpiresUtc),at(post.observation.sourceExpiresUtc),at(p.pairPolicy.expiresUtc),at(post.observation.reviewedAtUtc)+120000,
  at(post.observation.sourceAvailableUtc)+600000,at(p.researchExpiryUtc))).toISOString();
 const c=await input.bundleWriter.connect();let rollback=false,discard=false,error:unknown;
 try{
  await c.query("BEGIN");await c.query("SET LOCAL statement_timeout='12000ms'");await c.query("SET LOCAL lock_timeout='2000ms'");
  const clock=await assertPhase7DerivedStorageActor(c,"phase7_bundle_writer_prod20261120",false,expiry);
  if(clock.getTime()<at(group.observedAtUtc))hold("COMPLETED_CLOCK_REGRESSION");
  insertAttempts++;
  const q=await c.query("INSERT INTO "+TABLE+"(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",[v.packetId,v.bundleSha256,v.approvalSha256,v.rowCount,v.researchExpiryUtc,Buffer.from(v.bytes)]);
  if(q.rowCount!==1)hold("INSERT_COUNT");
  insertSucceeded=true;
  await assertPhase7DerivedStorageActor(c,"phase7_bundle_writer_prod20261120",false,expiry);
  commit=true;await c.query("COMMIT");ack=true;
 }catch(e){error=e}
 finally{
  if(!commit){rollback=true;try{await c.query("ROLLBACK")}catch{discard=true;error=Error("HOLD_P7_CONDITIONAL_SETTLEMENT_ROLLBACK_UNACKNOWLEDGED")}}
  c.release(discard||commit&&!ack);
 }
 if(error){try{const read=await readExact(input.bundleReader,v,false);if(read.state==="EXACT")return result(true,read.observedAtUtc)}catch{/* one read only; no replay */}throw error}
 if(!ack||rollback)hold("UNKNOWN_COMMIT_NO_REPLAY");
 const final=await readExact(input.bundleReader,v,false);return result(false,final.observedAtUtc);
}

/** S012 standalone T6 actual settlement. It consumes only the branded
 * source-bound POST issuer, rereads both the exact Stage14 task proof and
 * committed POST evidence, then uses the existing V0116 writer/readback
 * actors. No T24 evidence, provider call, source mapping or new table is
 * introduced. */
export async function settleP7StandaloneT6ConditionalSchedule(input:{trust:P6StandaloneT6ScheduleReceiptTrust;issued:P6StandaloneT6ActualPostIssue;
 committedPost:P6PostCommittedScope;contract:Phase7DerivedReleaseContract;profile:Phase7ReviewedTransformationProfile;
 sourcePool:Pick<Pool,"connect">;scopedReader:Pick<Pool,"connect">;bundleWriter:Pick<Pool,"connect">;bundleReader:Pick<Pool,"connect">}){
 requireP6StandaloneT6ActualPostIssue(input.issued);
 const issued=input.issued,issuedPair=issued.privatePair,pre=issuedPair.privatePreReceipt,post=issuedPair.privatePostReceipt,
  taskSha=issued.privateTaskPacketSha256;
 const policy=readP6StandaloneT6SchedulePolicy(input.trust.policyBytes,input.trust.expectedPolicySha256);
 if(new Set([input.sourcePool,input.scopedReader,input.bundleWriter,input.bundleReader]).size!==4||
  hash(input.contract)!==policy.contractSha256||hash(input.profile)!==policy.profileSha256||
  input.contract.researchExpiryUtc!==policy.researchExpiryUtc||
  hash(input.committedPost)!==post.committedPostScopeSha256||hash(input.committedPost)!==hash(issued.privateCommittedPost)||taskSha!==pre.stage14TaskPacketSha256)
  hold("STANDALONE_ACTUAL_SETTLEMENT_SCOPE");
 const group=await readPhase7ConditionalT6ScopedGroup(input.scopedReader,"phase7_post_scoped_prod20261120",input.contract,input.profile,
  issued.privateAnchor,policy.pairPolicy.protocolSha256,taskSha,"SETTLEMENT_AFTER_FROZEN_W");
 if(group.conditionalTaskProof.packetSha256!==taskSha||group.conditionalTaskProof.postCommitReceiptSha256!==issuedPair.privateCommit.receiptSha256)
  hold("STANDALONE_TASK_PROOF_CHANGED");
 const t6=group.fragments.filter(f=>f.packet.rows.length===1&&f.packet.rows[0].horizon==="T-6h");
 if(t6.length!==1||hash(t6[0].packet)!==pre.t6OriginalPacketSha256||hash(t6)!==post.fragmentsSha256||hash(issued.privateAnchor)!==post.preAnchorSha256)
  hold("STANDALONE_T6_FRAGMENT_CHANGED");
 const actual=await readP6CommittedPostOutcomeObservability(input.sourcePool,input.committedPost);
 requireP6CommittedPostOutcomeObservability(actual);
 const matching=actual.privateDecisions.filter(d=>d.draft.flightInstanceId===pre.observation.serviceKey&&d.draft.horizon==="T-6h"),
  anchors=actual.privatePreservationAnchors.filter(a=>a.flightInstanceId===pre.observation.serviceKey&&a.horizon==="T-6h");
 if(matching.length!==1||anchors.length!==1||hash(anchors[0])!==hash(issued.privateAnchor)||
  matching[0].reportedScheduledUtc!==post.observation.scheduledDepartureUtc||
  matching[0].postResponseSha256!==post.observation.sourceResponseSha256||matching[0].postDecodedBodySha256!==post.observation.sourceBodySha256||
  actual.privateSourceQueryId!==post.observation.sourceQueryId||actual.privateSourceResponseSha256!==post.observation.sourceResponseSha256||
  actual.privateOriginalAvailableAtUtc!==post.observation.sourceAvailableUtc||actual.privateSourceExpiresAtUtc!==post.observation.sourceExpiresUtc||
  actual.privateSourcePlannedUtc!==post.observation.sourcePlannedUtc||at(actual.privateObservedDbClockUtc)<at(group.observedAtUtc)||
  at(actual.privateObservedDbClockUtc)-at(issued.privateObservedDbClockUtc)>120000)
  hold("STANDALONE_ACTUAL_POST_READBACK_DRIFT");
 const candidate=prepareP7StandaloneT6ConditionalBundle({trust:input.trust,result:issuedPair,contract:input.contract,fragment:t6[0],preAnchor:issued.privateAnchor,fragments:t6});
 const validated=validateP7StandaloneT6ConditionalBundle(input.contract,candidate.bundle),approvalSha256=hash({
  schema:"v39.phase7.standalone-t6-conditional-settlement-approval.v1",policySha256:input.trust.expectedPolicySha256,
  stage14TaskPacketSha256:taskSha,t6OriginalPacketSha256:pre.t6OriginalPacketSha256,
  preReviewSha256:standaloneT6ReceiptSha256(issuedPair.privatePreWire),postReviewSha256:standaloneT6ReceiptSha256(issuedPair.privatePostWire),
  preCommitReceiptSha256:issuedPair.privateCommit.receiptSha256,committedPostScopeSha256:post.committedPostScopeSha256,
  bundleSha256:validated.bundleSha256});
 const v={...validated,approvalSha256};
 let insertAttempts=0,insertSucceeded=false,commit=false,ack=false;
 const result=(reused:boolean,observedAtUtc:string)=>({status:reused?"STANDALONE_T6_BUNDLE_EXACT_READBACK_NO_REPLAY":"STANDALONE_T6_BUNDLE_DURABLE_INDEPENDENT_READBACK",
  observedAtUtc,retainedRows:v.rowCount,conditionalObserved:1,physicalObserved:0,sourceMappingPersisted:false,trainingPublicationAuthorized:false,providerCalls:0,
  databaseWrites:insertSucceeded&&commit?1:0,insertAttempts,commitAcknowledged:ack,independentlyReadBack:true});
 const prior=await readExact(input.bundleReader,v,true);if(prior.state==="EXACT")return result(true,prior.observedAtUtc);
 const expiry=new Date(Math.min(at(pre.observation.sourceExpiresUtc),at(post.observation.sourceExpiresUtc),at(policy.pairPolicy.expiresUtc),
  at(post.observation.reviewedAtUtc)+120000,at(post.observation.sourceAvailableUtc)+600000,at(policy.researchExpiryUtc))).toISOString();
 const c=await input.bundleWriter.connect();let rollback=false,discard=false,error:unknown;
 try{
  await c.query("BEGIN");await c.query("SET LOCAL statement_timeout='12000ms'");await c.query("SET LOCAL lock_timeout='2000ms'");
  const clock=await assertPhase7DerivedStorageActor(c,"phase7_bundle_writer_prod20261120",false,expiry);
  if(clock.getTime()<at(group.observedAtUtc))hold("COMPLETED_CLOCK_REGRESSION");
  insertAttempts++;
  const q=await c.query("INSERT INTO "+TABLE+"(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",
   [v.packetId,v.bundleSha256,v.approvalSha256,v.rowCount,v.researchExpiryUtc,Buffer.from(v.bytes)]);
  if(q.rowCount!==1)hold("INSERT_COUNT");insertSucceeded=true;
  await assertPhase7DerivedStorageActor(c,"phase7_bundle_writer_prod20261120",false,expiry);
  commit=true;await c.query("COMMIT");ack=true;
 }catch(e){error=e}
 finally{
  if(!commit){rollback=true;try{await c.query("ROLLBACK")}catch{discard=true;error=Error("HOLD_P7_STANDALONE_T6_SETTLEMENT_ROLLBACK_UNACKNOWLEDGED")}}
  c.release(discard||commit&&!ack);
 }
 if(error){try{const read=await readExact(input.bundleReader,v,false);if(read.state==="EXACT")return result(true,read.observedAtUtc)}catch{/* one independent read only; never replay */}throw error}
 if(!ack||rollback)hold("UNKNOWN_COMMIT_NO_REPLAY");
 const final=await readExact(input.bundleReader,v,false);return result(false,final.observedAtUtc);
}
