// Independent, nonpaid detached T6 PRE attestation. Reuse the exact
// signed roster, existing field proof, actual original and V0131 scoped
// task/fragment read. No historical read after cutoff or source expiry.
import {T24_WORDINGS} from "./t24-wording.mjs";
import {createHash} from "node:crypto";
import {productionActors} from "./roles.mjs";
import {readProductionEnrollmentPacket,readProductionPreReviewMaterial} from "./production.mjs";
import {createPreFieldProofVerifier,readPreProofBatchWithinWindow,readOptionalPreSupplementalWithinWindow} from "./pre.mjs";
import {isDerivedField,suppliedHere} from "./derived-features.mjs";
import {bindReviewedPreSupplementalConnection} from "./adsb-pre.mjs";
import {captureReviewedPreSupplementalRows,copyBoundedSourceBytes} from "./receipt.mjs";
import {buildCanonicalPreFragment,validateCanonicalPreFragment,researchDigest} from "./packet.mjs";
import {DETACHED_PRE_NOT_ISSUED,detachedPreNotIssuedReasons} from "./pre-attestation-reasons.mjs";
const need=(v,c)=>{if(!v)throw Error("UV022_PRE_ATTESTATION_"+c)};
const hash=x=>createHash("sha256").update(x).digest("hex");
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
const uuid=x=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(x);
const clock=x=>{const n=typeof x==="string"?Date.parse(x):NaN;need(Number.isFinite(n)&&new Date(n).toISOString()===x,"CLOCK");return n};
const db=x=>{need(x instanceof Date&&Number.isFinite(x.getTime()),"DB_CLOCK");return x.getTime()};
const iso=x=>new Date(x).toISOString();
// Explicit refusal to attest one member. The reason is a closed enum, never packet, proof or source material.
const notIssued=reason=>{need(detachedPreNotIssuedReasons.includes(reason),"NOT_ISSUED_REASON");return Object.freeze({status:DETACHED_PRE_NOT_ISSUED,reason,providerCalls:0,databaseWrites:0,physicalGateOutVerified:false})};
const actual=new WeakSet();
export function requireActualDetachedPreEvidence(value){need(actual.has(value),"ACTUAL_SCOPED_READBACK_REQUIRED");return value.privateEvidence}
export const detachedPreScopedSignature="phase7_private.read_detached_t6_pre_commit_v39(text,text,text,text,integer,text,text,text,text)";
const role=productionActors.POST_SCOPED.login;
const relations=["phase7_private.pre_fragment_v39","phase7_private.pre_source_link_v39","phase7_private.pre_preservation_policy_v39","phase7_private.derived_release_bundle_v39","clean.flight_snapshots","clean.flight_population","clean.fids_query_response","clean.phase5_fids_original_binding_v39","clean.phase5_fids_allowed_query_v39","clean.phase5_cd_pre_task_v39","clean.phase5_t24_postcommit_witness_v39"];
// Exact dedicated read-only actor. No direct source/snapshot/task or
// fragment privileges, public EXECUTE or caller-supplied database actor.
async function scopedClock(c){
 const q=await c.query("SELECT current_user actor,session_user login,current_database() db,current_setting('transaction_read_only') ro,current_setting('server_version_num')::int ver,pg_is_in_recovery() replica,clock_timestamp() AS at,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolbypassrls,r.rolreplication,EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) member,has_schema_privilege(current_user,'phase7_private','USAGE') can_use,has_schema_privilege(current_user,'phase7_private','CREATE') can_create,has_function_privilege(current_user,$1,'EXECUTE') can_scope,(SELECT count(*)<>cardinality($2::text[]) OR coalesce(bool_or(has_any_column_privilege(current_user,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(current_user,c.oid,'DELETE,TRUNCATE,TRIGGER')),true) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE (n.nspname||'.'||c.relname)=ANY($2::text[])) can_direct,EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid=to_regprocedure($1) AND a.grantee=0 AND a.privilege_type='EXECUTE') public_execute FROM pg_roles r WHERE r.rolname=current_user",[detachedPreScopedSignature,relations]);
 need(q.rowCount===1&&q.rows.length===1,"SCOPED_ACTOR");const x=q.rows[0];
 need(x.actor===role&&x.login===role&&x.db==="neondb"&&x.ro==="on"&&x.ver>=160000&&x.ver<170000&&x.can_use===true&&x.can_scope===true&&["replica","rolsuper","rolcreaterole","rolcreatedb","rolbypassrls","rolreplication","member","can_create","can_direct","public_execute"].every(k=>x[k]===false),"SCOPED_ACTOR");
 return db(x.at);
}
// Reconstruct only an independently signed, exact prepared fragment.
// This is a read-only byte check, not an issuance or label authority.
export function reconstructDetachedPreFragment({proof,packetPolicy,material}){
 const at=material.observedAtUtc,m=material.buildAt(at);
 // As in the writer, a value worked out here that the proof never signed (the
 // weather was not there when it was made) is left out. Anything signed, and
 // anything from an outside reader, is still compared exactly.
 const signed=new Set(proof.reviewedSupplementalFields??[]);
 const features=m.features.map(f=>isDerivedField(f.featureName)&&f.value!==null&&!signed.has(f.featureName)
  ?{featureName:f.featureName,value:null,source:null,sourceVersion:null,informationAvailableAt:null}:f);
 const fields=proof.bindCompleteFeatures(features,at,m.scope.sourceExpiresAtUtc),prepared=fields.preparedFragment;
 need(prepared,"PREPARED_PACKET_REQUIRED");
 const draft=buildCanonicalPreFragment(packetPolicy,{...m.scope,transformedAtUtc:at},features,{packetId:prepared.packetId,rowId:prepared.rowId,separatelyVerifiedFields:fields.separatelyVerifiedFields});
 need(draft.fullParityCandidate&&draft.packetSha256===prepared.packetSha256,"PREPARED_PACKET_DRIFT");
 return {material:m,prepared,draft};
}
export function createProductionDetachedPreEvidenceReader({sourcePool,scopedPool,scope,sourceReadTrust,packetPolicy,fieldProofTrust,authenticatePacket,readFieldProofBatch,shouldIssue,readArchivePresence,readArchivePresenceBatch,assertCommissioned,signal,readReviewedSupplemental,reviewedSupplementalSources}){
 need(typeof sourcePool?.connect==="function"&&typeof scopedPool?.connect==="function"&&sourcePool!==scopedPool&&typeof authenticatePacket==="function"&&typeof assertCommissioned==="function"&&typeof signal?.aborted==="boolean"&&typeof readFieldProofBatch==="function"&&(shouldIssue===undefined||typeof shouldIssue==="function")&&(readArchivePresence===undefined||typeof readArchivePresence==="function"&&shouldIssue===undefined)&&(readArchivePresenceBatch===undefined||typeof readArchivePresenceBatch==="function"&&typeof readArchivePresence==="function")&&scope?.manifestSha256===sourceReadTrust?.manifestSha256&&scope.rightsSha256===sourceReadTrust.rightsSha256&&scope.manifestSha256===packetPolicy?.review?.manifestSha256&&scope.rightsSha256===packetPolicy.review.rightsSha256&&fieldProofTrust?.policySha256===packetPolicy.reviewSha256,"SCOPE");
 const verifyProof=createPreFieldProofVerifier(fieldProofTrust),trust=structuredClone(scope),sourceTrust=structuredClone(sourceReadTrust);
 let supplementalReader;
 try{supplementalReader=bindReviewedPreSupplementalConnection({readReviewedSupplemental,reviewedSupplementalSources})}catch{/* Base-only proofs remain independent. */}
 const admitted=async()=>!signal.aborted&&await assertCommissioned()===true&&!signal.aborted;
 const prepare=async entry=>{
  if(!await admitted())return notIssued("ADMISSION_LOST");
  // Use one private copy for both authentication and subsequent routing.
  // The caller may replace or mutate its bytes while authentication awaits.
  const bytes=copyBoundedSourceBytes(entry?.bytes,1048576),packetSha256=entry?.packetSha256;
  need(bytes,"ENROLLMENT_BYTES");
  const checked=await readProductionEnrollmentPacket({bytes,packetSha256},trust,authenticatePacket);
  const packet=JSON.parse(bytes.toString("utf8")),p=packet.prePermit;
  if(p.horizon!=="T-6h"||p.identityEvidenceTier!=="CONDITIONAL_QUERY_FILTERED_SERVICE"||!p.reviewedStandaloneLaterNoT24||p.reviewedT24WitnessReceipt)return notIssued("OUTSIDE_T6_CONDITIONAL_STANDALONE_PATH");
  need(checked.reviewNotAfterMs!==null&&sha(packet.reviewArtifactSha256)&&p.expectedOperatorFlightNumber&&p.expectedDestinationIcao,"SIGNED_STANDALONE");
  // Check the actual committed task/link FIRST. Pending or missing PRE
  // never opens the full original or consumes a field-proof read.
  const c=await scopedPool.connect();let rollback=false,z,scopedAt,deadline;
  try{
   await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
   await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='1500ms'");
   const before=await scopedClock(c);deadline=Math.min(checked.reviewNotAfterMs,checked.cutoff);
   if(before+2000>=deadline){rollback=true;await c.query("ROLLBACK");return notIssued("DEADLINE_PRESSURE_BEFORE_SCOPED_READ")}
   const q=await c.query("SELECT group_id::text AS group_id,row_id::text AS row_id,contract_sha256,profile_sha256,packet_sha256,packet_bytes,task_receipt_sha256,verified_at_utc,source_available_at_utc,source_expires_at_utc,source_body_sha256,source_population_query_id,source_response_sha256,selected_native_t_utc,config_sha256,selected_t_version,origin_icao,destination_icao,operator_number,evidence_not_after_utc FROM "+detachedPreScopedSignature.split("(")[0]+"($1,$2,$3,$4,$5,$6,$7,$8,$9)",[p.manifestSha256,p.expectedReviewedSourceRightsSha256,p.queryDigestSha256,checked.packetSha256,p.runDayIndex,p.airportIcao,p.reviewedFrameSha256,p.reviewedProtocolAmendmentSha256,p.flightInstanceId]);
   need(q.rowCount===q.rows.length&&q.rowCount<=1,"SCOPED_CARDINALITY");
   if(!q.rowCount){rollback=true;await c.query("ROLLBACK");return notIssued("NO_COMMITTED_SCOPED_ROW")}
   z=q.rows[0];deadline=Math.min(deadline,db(z.evidence_not_after_utc),db(z.source_expires_at_utc));
   need(uuid(z.group_id)&&uuid(z.row_id)&&sha(z.packet_sha256)&&z.contract_sha256===packetPolicy.review.contractSha256&&z.profile_sha256===packetPolicy.review.profileSha256&&Buffer.isBuffer(z.packet_bytes)&&hash(z.packet_bytes)===z.packet_sha256&&sha(z.task_receipt_sha256)&&db(z.verified_at_utc)<checked.cutoff&&db(z.verified_at_utc)<=before&&z.source_population_query_id===p.expectedSourcePopulationQueryId&&z.source_response_sha256===p.expectedSourceResponseSha256&&db(z.selected_native_t_utc)===clock(p.selectedTNativeUtc)&&z.config_sha256===p.reviewedConfigSha256&&z.origin_icao===p.airportIcao&&z.destination_icao===p.expectedDestinationIcao&&z.operator_number===p.expectedOperatorFlightNumber,"SCOPED_EXACT_COMMIT");
   scopedAt=await scopedClock(c);need(scopedAt>=before&&scopedAt+2000<deadline&&scopedAt-before<=120000,"SCOPED_FINAL_CLOCK");
   rollback=true;await c.query("ROLLBACK");
  }finally{try{if(!rollback)await c.query("ROLLBACK")}finally{c.release(true)}}
  if(!await admitted())return notIssued("ADMISSION_LOST");
  const ref={reference:{rowId:z.row_id,groupId:z.group_id,packetSha256:z.packet_sha256,horizon:"T-6h"},runDayIndex:p.runDayIndex};
  return {p,packet,checked,z,deadline,scopedAt,ref};
 };
 const complete=async (preparedRead,presenceOverride)=>{
  if(preparedRead?.status)return preparedRead;
  const {p,packet,checked,z,deadline,scopedAt,ref}=preparedRead;
  if(!await admitted())return notIssued("ADMISSION_LOST");
  // Verified or conflicting archived attestations are not reissued.
  // The protected signer provides a read-only exact-path presence check.
  if(readArchivePresence){
   const presence=presenceOverride??await readArchivePresence(ref,scopedAt);
   if(!await admitted())return notIssued("ADMISSION_LOST");
   if(presence==="VERIFIED")return Object.freeze({status:"DETACHED_PRE_ATTESTATION_ALREADY_VERIFIED",providerCalls:0,databaseWrites:0,physicalGateOutVerified:false});
   if(presence!=="ABSENT")return notIssued("ARCHIVE_PRESENCE_CONFLICT");
  }else if(shouldIssue&&await shouldIssue(ref,scopedAt)!==true)return notIssued("ISSUE_NOT_SELECTED");
  if(!await admitted())return notIssued("ADMISSION_LOST");
  // Batch preparation is only a read-only acceleration. Before any new
  // proof/source material, retain a conservative local deadline check;
  // the underlying source reader still authenticates its own DB clock.
  if(presenceOverride!==undefined&&Date.now()+2000>=deadline)return notIssued("DEADLINE_PRESSURE_BEFORE_SCOPED_READ");
  const wire=Object.hasOwn(packet,"phase7FieldProof")?packet.phase7FieldProof:(await readPreProofBatchWithinWindow(readFieldProofBatch,[p],signal,deadline))?.get(researchDigest(p));
  if(!wire)return notIssued("FIELD_PROOF_UNAVAILABLE");
  if(!await admitted())return notIssued("ADMISSION_LOST");
  const proof=verifyProof({permit:p,wire,policy:packetPolicy});
  // Only exact signed fields may be reread. The original scoped committed
  // receipt and archive absence were checked first. No after-cutoff query,
  // new observation, fabricated missing field or retry of a write.
  let supplemental=[];
  const external=proof.reviewedSupplementalFields.filter(f=>supplementalReader||!suppliedHere(f));
  if(external.length){
   if(!supplementalReader)return notIssued("SUPPLEMENTAL_READER_UNAVAILABLE");
   const claim=Object.freeze({flightInstanceId:p.flightInstanceId,selectedNativeTUtc:p.selectedTNativeUtc,
    manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,horizon:p.horizon,
    cutoffUtc:iso(checked.cutoff)});
   const wanted=external;
   try{
    const got=await readOptionalPreSupplementalWithinWindow(supplementalReader,
     {claim,permit:structuredClone(p),fieldNames:wanted,signal},Math.min(deadline,proof.validUntilMs));
    // Detached attestation must reconstruct the exact committed packet.
    // Unlike ordinary PRE, a missing signed field cannot be substituted.
    if(!got)return notIssued("SUPPLEMENTAL_UNAVAILABLE");
    // S201: a partial or malformed optional source is an outage, not absence.
    const captured=captureReviewedPreSupplementalRows(got,wanted);
    if(captured.unavailable!==0)return notIssued("SUPPLEMENTAL_UNAVAILABLE");
    supplemental=captured.receipts;
   }catch{return notIssued("SUPPLEMENTAL_UNAVAILABLE")}
   if(!await admitted())return notIssued("ADMISSION_LOST");
  }
  const material=await readProductionPreReviewMaterial({pool:sourcePool,permit:p,sourceReadTrust:sourceTrust,supplemental});
  if(!material)return notIssued("SOURCE_MATERIAL_UNAVAILABLE");
  if(!await admitted())return notIssued("ADMISSION_LOST");
  const now=clock(material.observedAtUtc),source=material.privateSourceEvidence,verified=db(z.verified_at_utc);
  need(sha(source?.bodySha256)&&clock(source.availableAtUtc)<=now&&now>=scopedAt&&now-scopedAt<=120000&&now+2000<Math.min(deadline,proof.validUntilMs),"ACTUAL_SOURCE_PROOF");
  const {material:m,prepared,draft}=reconstructDetachedPreFragment({proof,packetPolicy,material});
  need(now+2000<clock(m.scope.sourceExpiresAtUtc),"ACTUAL_SOURCE_PROOF");
  need(draft.fullParityCandidate&&draft.packetSha256===prepared.packetSha256&&z.row_id===prepared.rowId&&z.packet_sha256===prepared.packetSha256&&z.packet_bytes.equals(Buffer.from(draft.bytes))&&verified>=proof.validFromMs&&db(z.source_available_at_utc)===clock(source.availableAtUtc)&&db(z.source_expires_at_utc)===clock(m.scope.sourceExpiresAtUtc)&&z.source_body_sha256===source.bodySha256&&z.selected_t_version===m.scope.selectedTVersion,"PREPARED_PACKET_DRIFT");
  validateCanonicalPreFragment(packetPolicy,{groupId:z.group_id,contractSha256:z.contract_sha256,profileSha256:z.profile_sha256,packetSha256:z.packet_sha256,packet:draft.packet});
  if(!await admitted())return notIssued("ADMISSION_LOST");
   const evidence=Object.freeze({reference:Object.freeze({rowId:z.row_id,groupId:z.group_id,packetSha256:z.packet_sha256,horizon:"T-6h"}),runDayIndex:p.runDayIndex,manifestSha256:p.manifestSha256,rightsSha256:p.expectedReviewedSourceRightsSha256,protocolSha256:p.reviewedProtocolAmendmentSha256,originIcao:z.origin_icao,destinationIcao:z.destination_icao,flightNumber:z.operator_number,preOpportunityId:p.queryDigestSha256,preOriginalSha256:source.bodySha256,firstScheduledDepartureMs:clock(p.selectedTNativeUtc),preAvailableMs:clock(source.availableAtUtc),preVerifiedMs:verified,sourceExpiresAtUtc:m.scope.sourceExpiresAtUtc,reviewedAtUtc:iso(now),preCommitReceiptSha256:z.task_receipt_sha256,preReceiptSha256:researchDigest({packetSha256:checked.packetSha256,fieldProof:wire}),sourceFreezeReviewSha256:researchDigest({packetSha256:checked.packetSha256,fieldProof:wire,sourceResponseSha256:p.expectedSourceResponseSha256,bodySha256:source.bodySha256,fragmentSha256:z.packet_sha256}),missingT24ReviewSha256:researchDigest({packetSha256:checked.packetSha256,reviewArtifactSha256:packet.reviewArtifactSha256,standalone:p.reviewedStandaloneLaterNoT24,actualScopedCommitReceiptSha256:z.task_receipt_sha256}),
    // Carried only when it is not the usual wording, so earlier receipts keep their shape.
    ...(p.reviewedStandaloneLaterNoT24.missingT24Class===T24_WORDINGS[1].missingT24Class?{missingT24Class:T24_WORDINGS[1].missingT24Class}:{})});
   const out=Object.freeze(Object.defineProperty({status:"ACTUAL_DETACHED_PRE_COMMIT_VERIFIED_NO_GO",providerCalls:0,databaseWrites:0,physicalGateOutVerified:false},"privateEvidence",{value:evidence,enumerable:false}));actual.add(out);return out;
 };
 const read=async entry=>complete(await prepare(entry));
 if(readArchivePresenceBatch)Object.defineProperty(read,"prepareBatch",{value:async(entries,softDeadlineMs=Infinity)=>{
  need(Array.isArray(entries)&&entries.length>=1&&entries.length<=4&&(softDeadlineMs===Infinity||Number.isFinite(softDeadlineMs)),"ARCHIVE_BATCH_BOUND");
  // Prepare only a small, issue-budget-bounded group. Every member still
  // crosses the native V0131 exact committed task boundary first.
  const items=[];
  for(const entry of entries){
   if(signal.aborted||Date.now()>=softDeadlineMs){items.push({result:notIssued("ADMISSION_LOST")});continue}
   try{
    const v=await prepare(entry);
    items.push(v?.status?{result:v}:{prepared:v});
   }catch(error){items.push({error})}
  }
  const eligible=items.filter(x=>x.prepared).map(x=>({ref:x.prepared.ref,scopedAt:x.prepared.scopedAt}));
  let states;
  if(eligible.length&&!signal.aborted&&Date.now()<softDeadlineMs){
   try{states=await readArchivePresenceBatch(eligible);need(states instanceof Map,"ARCHIVE_BATCH_RESULT")}catch{states=undefined}
  }
  // An absent key in a successfully returned batch is NOT absence. On
  // global transport failure only, retain the existing exact single read.
  return items.map(item=>async()=>{
   if(item.error)throw item.error;
   if(item.result)return item.result;
   const state=states===undefined?undefined:states.get(researchDigest(item.prepared.ref))??"UNVERIFIED";
   need(state===undefined||["VERIFIED","UNVERIFIED","ABSENT"].includes(state),"ARCHIVE_BATCH_STATE");
   return complete(item.prepared,state);
  });
 },enumerable:false});
 return read;
}
