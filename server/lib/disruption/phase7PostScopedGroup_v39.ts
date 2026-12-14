/** Scoped read of already-durable PRE fragments and independently reviewed
 * final group persistence. Never read expired FIDS or write source linkage.
 * This adapter is not a commissioning approval or an outcome reviewer.
 */
import {createHash} from "node:crypto";
import type {Pool,PoolClient} from "pg";
import type {P6PostPreservationAnchor} from "./phase6ActualPostOutcomeObservability_v39";
import type {Phase7DerivedReleaseContract} from "./phase6DerivedTrainingReleaseContract_v39";
import type {Phase7ReviewedTransformationProfile} from "./phase7ReviewedSourceTransformation_v39";
import {serializePhase7DerivedReleasePacket,type Phase7DerivedReleasePacket} from "./phase6DerivedTrainingReleasePacket_v39";
import {assemblePhase7FinalGroupCandidate,type Phase7StoredPreFragment,type Phase7GroupOutcomeScope,type Phase7FinalAssemblyIds} from "./phase7FinalGroupAssembly_v39";
import {hashPhase7DurableCandidate,writeReviewedPhase7DurableBundle,type Phase7DurableDerivedBundle,type Phase7DurableBundleApproval} from "./phase7DurableDerivedBundleCandidate_v39";
const H=/^[a-f0-9]{64}$/,UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const role=(s:string)=>/^[a-z][a-z0-9_]{4,62}$/.test(s)&&!["postgres","neondb_owner"].includes(s);
const hold=(s:string):never=>{throw Error("HOLD_P7_SCOPED_POST_GROUP_"+s);};
// Only a locally observed source deadline may be isolated by the page.
// A shared contract deadline, malformed clock or DB error is never this type.
class ScopedSourceExpired extends Error {
 constructor(readonly observedAt:Date){super("HOLD_P7_SCOPED_POST_GROUP_EXPIRED_DURING_READ");}
}
const sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
const fn="phase7_private.read_bound_pre_group_v39(text,bigint,text,text,integer,text,text)";
const conditionalFn="phase7_private.read_bound_conditional_t6_group_v39(text,bigint,text,text,integer,text,text,text,text)";
export const P7_POST_CONDITIONAL_T6_GROUP_SQL="SELECT group_id::text AS group_id,contract_sha256,profile_sha256,packet_sha256,packet_bytes,verified_task_packet_sha256,verified_task_receipt_sha256 FROM phase7_private.read_bound_conditional_t6_group_v39($1,$2::bigint,$3,$4,$5::integer,$6,$7,$8,$9)";
export const P7_POST_SCOPED_GROUP_SQL="SELECT group_id::text AS group_id,contract_sha256,profile_sha256,packet_sha256,packet_bytes FROM phase7_private.read_bound_pre_group_v39($1,$2::bigint,$3,$4,$5::integer,$6,$7)";
async function assertPhase7PostScopedActor(c:import("pg").PoolClient,expectedRole:string,expiryMs:number,scopedFn=fn){
 if(!role(expectedRole)||!Number.isFinite(expiryMs))hold("BAD_PREFLIGHT_SCOPE");
  const relations=["phase7_private.pre_fragment_v39","phase7_private.pre_source_link_v39","phase7_private.pre_preservation_policy_v39","phase7_private.derived_release_bundle_v39","clean.flight_snapshots","clean.flight_population","clean.fids_query_response","clean.phase5_fids_original_binding_v39",...(scopedFn===conditionalFn?["clean.phase5_fids_allowed_query_v39","clean.phase5_cd_pre_task_v39"]:[])];
  const q=(await c.query("SELECT current_user actor,session_user login,current_database() db,current_setting('transaction_read_only') ro,current_setting('server_version_num')::int version,pg_is_in_recovery() replica,clock_timestamp() AS at,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolbypassrls,r.rolreplication,EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) AS member,has_schema_privilege(current_user,'phase7_private','USAGE') can_use,has_schema_privilege(current_user,'phase7_private','CREATE') can_create,has_function_privilege(current_user,$1,'EXECUTE') can_scope,(SELECT count(*)<>cardinality($2::text[]) OR coalesce(bool_or(has_any_column_privilege(current_user,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') OR has_table_privilege(current_user,c.oid,'DELETE,TRUNCATE,TRIGGER')),true) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE (n.nspname||'.'||c.relname)=ANY($2::text[])) AS can_direct FROM pg_roles r WHERE r.rolname=current_user",[scopedFn,relations])).rows;
  const x=q[0];
  if(q.length!==1||x.actor!==expectedRole||x.login!==expectedRole||x.db!=="neondb"||x.ro!=="on"||x.version<160000||x.version>=170000||x.replica!==false||x.can_use!==true||x.can_scope!==true||["rolsuper","rolcreaterole","rolcreatedb","rolbypassrls","rolreplication","member","can_create","can_direct"].some(k=>x[k]!==false)||
     !(x.at instanceof Date)||!Number.isFinite(x.at.getTime())||x.at.getTime()>=expiryMs)hold("READER_SCOPE_OR_CLOCK");
 return x;
}
/** F048 cleanup parity: a successful read is not returned before an
 * acknowledged rollback; never recycle a session of uncertain state. */
async function withScopedRead<T>(reader:Pick<Pool,"connect">,read:(c:import("pg").PoolClient)=>Promise<T>):Promise<T>{
 const c=await reader.connect();
 let rollbackAttempted=false,discard=false;
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'");
  const result=await read(c);
  rollbackAttempted=true;
  try{await c.query("ROLLBACK");}catch{discard=true;hold("ROLLBACK_UNACKNOWLEDGED");}
  return result;
 }catch(e){
  if(!rollbackAttempted){
   try{await c.query("ROLLBACK");}catch{discard=true;hold("ROLLBACK_UNACKNOWLEDGED");}
  }
  throw e;
 }finally{c.release(discard);}
}
/** Check the same exact scoped-reader grants before a paid POST. */
export async function preflightPhase7PostScopedReader(reader:Pick<Pool,"connect">,expectedRole:string,contract:Phase7DerivedReleaseContract){
 return withScopedRead(reader,async c=>{const x=await assertPhase7PostScopedActor(c,expectedRole,Date.parse(contract.researchExpiryUtc));return (x.at as Date).toISOString();});
}
/** Separate conditional reader readiness, even on an empty candidate page.
 * Native or historical V0115 access does not prove the current watermark overload. */
export async function preflightPhase7ConditionalT6ScopedReader(reader:Pick<Pool,"connect">,expectedRole:string,contract:Phase7DerivedReleaseContract){
 return withScopedRead(reader,async c=>{const x=await assertPhase7PostScopedActor(c,expectedRole,Date.parse(contract.researchExpiryUtc),conditionalFn);return (x.at as Date).toISOString();});
}
export async function readPhase7PostScopedGroup(reader:Pick<Pool,"connect">,expectedRole:string,contract:Phase7DerivedReleaseContract,profile:Phase7ReviewedTransformationProfile,a:P6PostPreservationAnchor):Promise<{fragments:Phase7StoredPreFragment[];observedAtUtc:string}>{
 return readScopedGroup(reader,expectedRole,contract,profile,a);
}
/** Native POST only: an authenticated local source expiry is a held group,
 * not a complete outcome, and never permits another provider call. Other
 * failures (including an unacknowledged rollback) are still fatal. */
export async function readPhase7PostScopedGroupIfLive(reader:Pick<Pool,"connect">,expectedRole:string,contract:Phase7DerivedReleaseContract,profile:Phase7ReviewedTransformationProfile,a:P6PostPreservationAnchor){
 try{return await readPhase7PostScopedGroup(reader,expectedRole,contract,profile,a);}
 catch(e){
  if(e instanceof ScopedSourceExpired&&e.observedAt instanceof Date&&Number.isFinite(e.observedAt.getTime())&&
     e.observedAt.getTime()>=Date.parse(a.sourceExpiresAtUtc)&&e.observedAt.getTime()<Date.parse(contract.researchExpiryUtc))return null;
  throw e;
 }
}
/** Conditional schedule-revision lane only; no native physical inference. */
type ConditionalTaskProof={readonly packetSha256:string;readonly postCommitReceiptSha256:string};
export type P7ConditionalGroupWatermarkMode="PLANNING_BEFORE_W"|"SETTLEMENT_AFTER_FROZEN_W";
type ConditionalGroupScope={protocolSha256:string;expectedSignedPacketSha256:string;mode:P7ConditionalGroupWatermarkMode};
function assertConditionalScope(a:P6PostPreservationAnchor,protocolSha256:string,expectedSignedPacketSha256:string){
 if(a?.horizon!=="T-6h"||typeof a.flightInstanceId!=="string"||!/^leg:g5a:[a-f0-9]{64}$/.test(a.flightInstanceId)||
    typeof protocolSha256!=="string"||!H.test(protocolSha256)||typeof expectedSignedPacketSha256!=="string"||!H.test(expectedSignedPacketSha256))hold("CONDITIONAL_T6_SCOPE");
}
type ScopedGroup={fragments:Phase7StoredPreFragment[];observedAtUtc:string;conditionalTaskProof?:ConditionalTaskProof};
type ConditionalGroup=ScopedGroup&{conditionalTaskProof:ConditionalTaskProof};
function requireConditionalProof(result:ScopedGroup):ConditionalGroup{
 if(!result.conditionalTaskProof)return hold("SIGNED_TASK_PROOF_UNAVAILABLE");
 return result as ConditionalGroup;
}
export async function readPhase7ConditionalT6ScopedGroup(reader:Pick<Pool,"connect">,expectedRole:string,contract:Phase7DerivedReleaseContract,profile:Phase7ReviewedTransformationProfile,a:P6PostPreservationAnchor,protocolSha256:string,expectedSignedPacketSha256:string,mode:P7ConditionalGroupWatermarkMode="PLANNING_BEFORE_W"){
 assertConditionalScope(a,protocolSha256,expectedSignedPacketSha256);
 if(mode!=="PLANNING_BEFORE_W"&&mode!=="SETTLEMENT_AFTER_FROZEN_W")hold("CONDITIONAL_WATERMARK_MODE");
 return requireConditionalProof(await readScopedGroup(reader,expectedRole,contract,profile,a,{protocolSha256,expectedSignedPacketSha256,mode}));
}
function assertScopedAnchor(expectedRole:string,contract:Phase7DerivedReleaseContract,a:P6PostPreservationAnchor){
 if(!role(expectedRole)||!a||a.ambiguousIdentity||!(/^[1-9][0-9]{0,17}$/).test(a.snapshotId)||
  ![a.manifestSha256,a.rightsSha256,a.queryDigestSha256,a.frameSha256].every(v=>H.test(v))||
  !Number.isSafeInteger(a.runDayIndex)||a.runDayIndex<1||a.runDayIndex>31||!(/^[A-Z0-9]{4}$/).test(a.airportIcao)||
  !Number.isFinite(Date.parse(a.sourceExpiresAtUtc))||!Number.isFinite(Date.parse(contract.researchExpiryUtc)))hold("BAD_ANCHOR");
}
async function readScopedGroup(reader:Pick<Pool,"connect">,expectedRole:string,contract:Phase7DerivedReleaseContract,profile:Phase7ReviewedTransformationProfile,a:P6PostPreservationAnchor,conditional?:ConditionalGroupScope):Promise<ScopedGroup>{
 assertScopedAnchor(expectedRole,contract,a);
 return withScopedRead(reader,async c=>{
  const x=await assertPhase7PostScopedActor(c,expectedRole,conditional===undefined?Date.parse(contract.researchExpiryUtc):
   Math.min(Date.parse(a.sourceExpiresAtUtc),Date.parse(contract.researchExpiryUtc)),conditional===undefined?fn:conditionalFn);
  // The existing exact actor/contract check must pass first. Do not even
  // invoke the scoped source function after the authenticated deadline.
  if(conditional===undefined&&x.at.getTime()>=Date.parse(a.sourceExpiresAtUtc))throw new ScopedSourceExpired(x.at);
  return readScopedGroupInTransaction(c,contract,profile,a,x.at,conditional);
 });
}
async function readScopedGroupInTransaction(c:PoolClient,contract:Phase7DerivedReleaseContract,profile:Phase7ReviewedTransformationProfile,a:P6PostPreservationAnchor,startedAt:Date,conditional?:ConditionalGroupScope):Promise<ScopedGroup>{
  const args=[a.manifestSha256,a.snapshotId,a.rightsSha256,a.queryDigestSha256,a.runDayIndex,a.airportIcao,a.frameSha256];
  const q2=conditional===undefined?await c.query(P7_POST_SCOPED_GROUP_SQL,args):await c.query(P7_POST_CONDITIONAL_T6_GROUP_SQL,[...args,conditional.protocolSha256,conditional.mode]);
  if(q2.rowCount!==q2.rows.length||q2.rows.length<1||q2.rows.length>3)hold("FRAGMENT_COUNT");
  let conditionalTaskProof:ConditionalTaskProof|undefined;
  if(conditional){
   const first=q2.rows[0];
   if(typeof first.verified_task_packet_sha256!=="string"||first.verified_task_packet_sha256!==conditional.expectedSignedPacketSha256||
      typeof first.verified_task_receipt_sha256!=="string"||!H.test(first.verified_task_receipt_sha256)||
      q2.rows.some(z=>z.verified_task_packet_sha256!==first.verified_task_packet_sha256||z.verified_task_receipt_sha256!==first.verified_task_receipt_sha256))
    hold("SIGNED_TASK_PACKET_OR_RECEIPT_MISMATCH");
   conditionalTaskProof=Object.freeze({packetSha256:first.verified_task_packet_sha256,postCommitReceiptSha256:first.verified_task_receipt_sha256});
  }
  const contractSha256=hashPhase7DurableCandidate(contract),profileSha256=hashPhase7DurableCandidate(profile);
  const fragments=q2.rows.map((z):Phase7StoredPreFragment=>{
   if(!UUID.test(z.group_id)||z.contract_sha256!==contractSha256||z.profile_sha256!==profileSha256||!Buffer.isBuffer(z.packet_bytes)||z.packet_bytes.length>65536||sha(z.packet_bytes)!==z.packet_sha256)hold("FRAGMENT_BINDING");
   const packet=JSON.parse(z.packet_bytes.toString("utf8")) as Phase7DerivedReleasePacket;
   if(serializePhase7DerivedReleasePacket(contract,packet)!==z.packet_bytes.toString("utf8")||packet.rows.length!==1||packet.rows[0].censoring!=="not_due"||
      packet.rows[0].cohortBucket!==a.runDayIndex-1||packet.rows[0].split!==(a.runDayIndex<=20?"train":a.runDayIndex<=25?"validation":"test")||
      Object.values(packet.rows[0].labelBuckets).some(v=>v!==null))hold("FRAGMENT_PAYLOAD");
   return {groupId:z.group_id,contractSha256:z.contract_sha256,profileSha256:z.profile_sha256,packetSha256:z.packet_sha256,packet};
  });
  if(fragments.some(f=>f.groupId!==fragments[0].groupId)||new Set(fragments.map(f=>f.packet.rows[0].horizon)).size!==fragments.length||
   !fragments.some(f=>f.packet.rows[0].horizon===a.horizon))hold("ANCHOR_GROUP_DRIFT");
  const at=(await c.query("SELECT clock_timestamp() AS at")).rows[0]?.at;
  if(!(at instanceof Date)||!Number.isFinite(at.getTime())||at<startedAt||at.getTime()>=Date.parse(contract.researchExpiryUtc))hold("EXPIRED_DURING_READ");
  if(at.getTime()>=Date.parse(a.sourceExpiresAtUtc))throw new ScopedSourceExpired(at);
  const result={fragments,observedAtUtc:at.toISOString()};
  return conditionalTaskProof?Object.freeze(Object.defineProperty(result,"conditionalTaskProof",{value:conditionalTaskProof,enumerable:false})):result;
}
/** One bounded nonpaid planning page: share the existing restricted actor
 * and repeatable-read snapshot, not any identity or packet validation.
 * The STRICT V0115 no-row exception can be rolled back to a savepoint
 * without abandoning independently valid peers. A local source expiry
 * observed after a successful read also drops only that peer. Other faults stay fatal.
 * This is not a paid admission; the final producer still rereads live data. */
export async function readPhase7ConditionalT6ScopedGroupPage(reader:Pick<Pool,"connect">,expectedRole:string,contract:Phase7DerivedReleaseContract,profile:Phase7ReviewedTransformationProfile,protocolSha256:string,items:readonly {anchor:P6PostPreservationAnchor;expectedSignedPacketSha256:string}[]){
 if(!Array.isArray(items)||items.length>16||typeof protocolSha256!=="string"||!H.test(protocolSha256)||items.some(x=>!x?.anchor)||new Set(items.map(x=>x.anchor.snapshotId)).size!==items.length||
    new Set(items.map(x=>x.anchor.flightInstanceId)).size!==items.length)hold("CONDITIONAL_PAGE_SCOPE");
 for(const item of items){assertConditionalScope(item.anchor,protocolSha256,item.expectedSignedPacketSha256);assertScopedAnchor(expectedRole,contract,item.anchor);}
 return withScopedRead(reader,async c=>{
  const x=await assertPhase7PostScopedActor(c,expectedRole,Date.parse(contract.researchExpiryUtc),conditionalFn);
  let last:Date=x.at;
  const results:(ConditionalGroup|null)[]=[];
  for(const item of items){
   // Expiry of this independent candidate is an unavailable peer, not
   // an authorization to read it or a failure of the shared reader.
   if(last.getTime()>=Date.parse(item.anchor.sourceExpiresAtUtc)){results.push(null);continue;}
   await c.query("SAVEPOINT scoped_conditional_peer");
   let result:ConditionalGroup;
   try{result=requireConditionalProof(await readScopedGroupInTransaction(c,contract,profile,item.anchor,last,{protocolSha256,expectedSignedPacketSha256:item.expectedSignedPacketSha256,mode:"PLANNING_BEFORE_W"}));}
   catch(e){
    if(e instanceof ScopedSourceExpired){
     // SQL completed successfully; the local clock invalidated only this
     // source. No transaction error to roll back, and do not return its bytes.
     last=e.observedAt;
     if(last.getTime()-x.at.getTime()>120000)hold("CONDITIONAL_PAGE_CLOCK");
     results.push(null);
     continue;
    }
    if((e as {code?:string})?.code!=="P0002")throw e;
    try{await c.query("ROLLBACK TO SAVEPOINT scoped_conditional_peer");}
    catch{return hold("PEER_ROLLBACK_UNACKNOWLEDGED");}
    // A STRICT no-row result still consumed time. Refresh the restricted
    // clock before reading the next peer, including after rollback recovery.
    // Do not carry a stale lifetime or page budget across a missing group.
    const recovered=(await c.query("SELECT clock_timestamp() AS at")).rows[0]?.at;
    if(!(recovered instanceof Date)||!Number.isFinite(recovered.getTime())||recovered<last||
       recovered.getTime()-x.at.getTime()>120000||recovered.getTime()>=Date.parse(contract.researchExpiryUtc))hold("CONDITIONAL_PAGE_CLOCK");
    last=recovered;
    results.push(null);
    continue;
   }
   last=new Date(result.observedAtUtc);
   if(last.getTime()-x.at.getTime()>120000)hold("CONDITIONAL_PAGE_CLOCK");
   results.push(result);
   // No release round trip: at most sixteen same-named savepoints, all
   // discarded by the mandatory acknowledged outer ROLLBACK.
  }
  const completed=(await c.query("SELECT clock_timestamp() AS at")).rows[0]?.at;
  if(!(completed instanceof Date)||!Number.isFinite(completed.getTime())||completed<last||
     completed.getTime()-x.at.getTime()>120000||completed.getTime()>=Date.parse(contract.researchExpiryUtc))hold("CONDITIONAL_PAGE_CLOCK");
  // An earlier peer can expire before the bounded page completes. Return
  // no fragment from that peer, while retaining still-live groups.
  return {results:results.map((z,i)=>completed.getTime()>=Date.parse(items[i].anchor.sourceExpiresAtUtc)?null:z),observedAtUtc:completed.toISOString()};
 });
}
/** The external reviewer must authenticate settlement and exact same-leg
 * evidence, including any expired comparator, before returning this scope.
 * A review of the exact resulting bundle is separate; no self-generated
 * review hashes and no promotion of unverified POST observations. */
export async function finalizeReviewedPhase7PostGroup(input:{
 writer:Pool;reader:Pool;writerRole:string;readerRole:string;
 contract:Phase7DerivedReleaseContract;profile:Phase7ReviewedTransformationProfile;
 anchor:P6PostPreservationAnchor;fragments:readonly Phase7StoredPreFragment[];
 scope:Phase7GroupOutcomeScope;releasedAtUtc:string;assemblyIds?:Phase7FinalAssemblyIds;
 independentlyApproveExactBundle:(b:Readonly<Phase7DurableDerivedBundle>)=>Promise<Phase7DurableBundleApproval>;
}){
 const {anchor:a,scope:s}=input;
 if(a.ambiguousIdentity||!input.fragments.some(f=>f.packet.rows[0]?.horizon===a.horizon)||
  Object.values(s.evidence).some(e=>e!=null&&(e.flightInstanceId!==a.flightInstanceId||e.selectedNativeTUtc!==a.selectedNativeTUtc))||
  (s.evidence[a.horizon]!=null&&(
   s.evidence[a.horizon]!.preIssuedAtUtc!==a.preIssuedAtUtc||s.evidence[a.horizon]!.originalSourceAvailableAtUtc!==a.originalSourceAvailableAtUtc||
   s.evidence[a.horizon]!.frozenSourceOriginalSha256!==a.sourceResponseSha256)))hold("REVIEW_NOT_BOUND_TO_LIVE_ANCHOR");
 const v=assemblePhase7FinalGroupCandidate(input.contract,input.profile,input.fragments,s,input.releasedAtUtc,input.assemblyIds);
 // Construct exact requested final bytes, not an approval. The independent
 // reviewer must return a valid review binding precisely these bytes.
 const bundle:Phase7DurableDerivedBundle={schema:"v39.phase7.durable-derived-bundle.v1",packet:v.packet,
  paired:{...v.association,schema:"v39.phase7.paired-derived-association-reviewed.v1",approvedForUse:true},continuous:v.continuous};
 const expected=hashPhase7DurableCandidate(bundle),approval=await input.independentlyApproveExactBundle(bundle);
 if(hashPhase7DurableCandidate(bundle)!==expected||approval?.bundleSha256!==expected)hold("EXACT_BUNDLE_REVIEW_DRIFT");
 return writeReviewedPhase7DurableBundle(input.writer,input.reader,input.contract,bundle,approval,{writerRole:input.writerRole,readerRole:input.readerRole},new Date(input.releasedAtUtc));
}
