/** Review-only durable release boundary; deliberately not called by a collector.
 * A genuine independent release decision, authentic source membership and
 * reviewed source-to-derived parity are upstream prerequisites. No ephemeral
 * mapping receipt, provider raw bytes, source identifier or clock enters storage.
 */
import {createHash} from "node:crypto";
import type {Pool} from "pg";
import {serializePhase7DerivedReleasePacket,type Phase7DerivedReleasePacket} from "./phase6DerivedTrainingReleasePacket_v39";
import type {Phase7DerivedReleaseContract,Phase7ReleaseCensoring,Phase6ReleaseHorizon,Phase7ReleaseSplit} from "./phase6DerivedTrainingReleaseContract_v39";
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const digest=(x:string)=>createHash("sha256").update(x,"utf8").digest("hex");
const H=/^[a-f0-9]{64}$/;
const validHash=(x:unknown):x is string=>typeof x==="string"&&H.test(x)&&!/^([a-f0-9])\1{63}$/.test(x);
const fail=(s:string):never=>{throw Error("PHASE7_DURABLE_BUNDLE_REJECTED:"+s)};
const need=(x:unknown,s:string)=>{if(!x)fail(s)};
const exact=(x:unknown,k:string[])=>x!==null&&typeof x==="object"&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null)&&Object.keys(x).length===k.length&&k.every(key=>Object.hasOwn(x,key));
export function serializePhase7DurableCandidate(x:unknown):string{
 if(x===null||typeof x!=="object")return JSON.stringify(x);
 if(Array.isArray(x))return "["+x.map(serializePhase7DurableCandidate).join(",")+"]";
 const o=x as Record<string,unknown>;
 return "{"+Object.keys(o).sort().map(k=>JSON.stringify(k)+":"+serializePhase7DurableCandidate(o[k])).join(",")+"}";
}
type Pair={groupId:string;split:Phase7ReleaseSplit;rows:readonly {horizon:Phase6ReleaseHorizon;releaseRowId:string}[]};
type Continuous={schema:"v39.phase7.continuous-gate-out-target-packet.v1";packetId:string;derivedPacketSha256:string;targetName:"gate_out_delay_minutes";unit:"minutes";primaryHorizon:"T-6h";rows:readonly {releaseRowId:string;value:number|null;censoring:Phase7ReleaseCensoring}[]};
export interface Phase7DurableDerivedBundle {
 schema:"v39.phase7.durable-derived-bundle.v1";
 packet:Phase7DerivedReleasePacket;
 paired:{schema:"v39.phase7.paired-derived-association-reviewed.v1";packetSha256:string;reviewEvidenceSha256:string;groups:readonly Pair[];sourceMappingPersisted:false;approvedForUse:true};
 continuous:Continuous;
}
export interface Phase7DurableBundleApproval {
 schema:"v39.phase7.durable-derived-bundle-independent-review.v1";
 contractSha256:string;
 bundleSha256:string;
 sourceParityReviewSha256:string;
 reconstructionReviewSha256:string;
 fieldReviewSha256:string;
 associationReviewSha256:string;
 continuousTargetReviewSha256:string;
 approvedForDurableStorage:true;
 sourceMappingPersisted:false;
 minTargetMinutes:number;
 maxTargetMinutes:number;
}
const approvedKeys=["schema","contractSha256","bundleSha256","sourceParityReviewSha256","reconstructionReviewSha256","fieldReviewSha256","associationReviewSha256","continuousTargetReviewSha256","approvedForDurableStorage","sourceMappingPersisted","minTargetMinutes","maxTargetMinutes"];
const RECORD="phase7_private.derived_release_bundle_v39";
export function validateDurableDerivedBundle(contract:Phase7DerivedReleaseContract,bundle:Phase7DurableDerivedBundle,approval:Phase7DurableBundleApproval,now:Date){
 need(exact(bundle,["schema","packet","paired","continuous"])&&bundle.schema==="v39.phase7.durable-derived-bundle.v1","bundle-shape");
 // Canonical packet validation checks the entire approved dictionary, missingness and censoring.
 const packetBytes=serializePhase7DerivedReleasePacket(contract,bundle.packet);
 const packetHash=digest(packetBytes),byId=new Map(bundle.packet.rows.map(x=>[x.releaseRowId,x]));
 const pair=bundle.paired,t=bundle.continuous;
 need(exact(approval,approvedKeys)&&approval.schema==="v39.phase7.durable-derived-bundle-independent-review.v1"&&approval.approvedForDurableStorage===true&&approval.sourceMappingPersisted===false&&approvedKeys.filter(x=>x.endsWith("Sha256")).every(k=>validHash(approval[k as keyof Phase7DurableBundleApproval]))&&approval.contractSha256===digest(serializePhase7DurableCandidate(contract)),"review-scope");
 need(Number.isFinite(now.getTime())&&Date.parse(contract.researchExpiryUtc)>now.getTime(),"research-expired");
 need(exact(pair,["schema","packetSha256","reviewEvidenceSha256","groups","sourceMappingPersisted","approvedForUse"])&&pair.schema==="v39.phase7.paired-derived-association-reviewed.v1"&&pair.approvedForUse===true&&pair.sourceMappingPersisted===false&&pair.packetSha256===packetHash&&pair.reviewEvidenceSha256===approval.associationReviewSha256&&Array.isArray(pair.groups)&&pair.groups.length>0&&pair.groups.length<=33333,"pair-review");
 const rowIds=new Set<string>(),groupIds=new Set<string>(),horizons=["T-24h","T-6h","T-90m"];
 for(const g of pair.groups){
  need(exact(g,["groupId","split","rows"])&&UUID.test(g.groupId)&&!groupIds.has(g.groupId)&&Array.isArray(g.rows)&&g.rows.length===3&&new Set(g.rows.map(x=>x.horizon)).size===3&&horizons.every(h=>g.rows.some(x=>x.horizon===h)),"pair-group");
  groupIds.add(g.groupId);
  for(const x of g.rows){
   const r=byId.get(x.releaseRowId);
   need(exact(x,["horizon","releaseRowId"])&&r&&r.horizon===x.horizon&&r.split===g.split&&!rowIds.has(x.releaseRowId),"pair-member");
   rowIds.add(x.releaseRowId);
  }
  need(new Set(g.rows.map(x=>byId.get(x.releaseRowId)?.cohortBucket)).size===1,"pair-cohort");
 }
 need(rowIds.size===byId.size,"pair-denominator");
 need(exact(t,["schema","packetId","derivedPacketSha256","targetName","unit","primaryHorizon","rows"])&&t.schema==="v39.phase7.continuous-gate-out-target-packet.v1"&&UUID.test(t.packetId)&&t.derivedPacketSha256===packetHash&&t.targetName==="gate_out_delay_minutes"&&t.unit==="minutes"&&t.primaryHorizon==="T-6h"&&Array.isArray(t.rows)&&Number.isFinite(approval.minTargetMinutes)&&Number.isFinite(approval.maxTargetMinutes)&&approval.minTargetMinutes<approval.maxTargetMinutes,"continuous-scope");
 const tIds=new Set<string>();
 for(const x of t.rows){
  const r=byId.get(x.releaseRowId);
  need(exact(x,["releaseRowId","value","censoring"])&&r?.horizon==="T-6h"&&r.censoring===x.censoring&&!tIds.has(x.releaseRowId),"continuous-member");
  need(x.censoring==="observed"?typeof x.value==="number"&&Number.isFinite(x.value)&&x.value>=approval.minTargetMinutes&&x.value<=approval.maxTargetMinutes:x.value===null,"continuous-value");
  tIds.add(x.releaseRowId);
 }
 need(tIds.size===bundle.packet.rows.filter(x=>x.horizon==="T-6h").length,"continuous-denominator");
 const bytes=serializePhase7DurableCandidate(bundle),bundleSha256=digest(bytes);
 need(Buffer.byteLength(bytes)<=32*1024*1024&&bundleSha256===approval.bundleSha256,"exact-reviewed-bundle-bytes");
 return {bytes,bundleSha256,packetId:bundle.packet.packetId,rowCount:byId.size,researchExpiryUtc:contract.researchExpiryUtc,approvalSha256:digest(serializePhase7DurableCandidate(approval))};
}
export const hashPhase7DurableCandidate=(x:unknown)=>digest(serializePhase7DurableCandidate(x));
type Verified=ReturnType<typeof validateDurableDerivedBundle>;
type Actor={writerRole:string;readerRole:string};
const roleName=(x:string)=>/^[a-z][a-z0-9_]{4,62}$/.test(x)&&!["postgres","neondb_owner"].includes(x);
export async function assertPhase7DerivedStorageActor(c:import("pg").PoolClient,expected:string,readOnly:boolean,expiryUtc:string,
 catalog?:{name:string;expression:string}){
 // Conditional readiness shares actor and exact constraint census in one
 // materialized snapshot, then reads the completion clock outside it.
 // Native callers keep the original SQL.
 const shape=catalog===undefined?"":",(SELECT count(*)=1 AND coalesce(bool_and(convalidated AND pg_get_constraintdef(oid,true) COLLATE \"C\" = $2::text COLLATE \"C\"),false) FROM pg_constraint WHERE conrelid='phase7_private.derived_release_bundle_v39'::regclass AND conname::text COLLATE \"C\"=$1::text COLLATE \"C\") AS exact_constraint";
 const fields="current_user actor,session_user login,current_setting('transaction_read_only') ro,current_database() db,pg_is_in_recovery() replica,r.rolsuper,r.rolcreaterole,r.rolcreatedb,r.rolbypassrls,r.rolreplication,EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) member,has_schema_privilege(current_user,'phase7_private','USAGE') AS can_use,has_schema_privilege(current_user,'phase7_private','CREATE') AS can_create,has_table_privilege(current_user,'phase7_private.derived_release_bundle_v39','SELECT') AS can_read,has_table_privilege(current_user,'phase7_private.derived_release_bundle_v39','INSERT') AS can_write,has_any_column_privilege(current_user,'phase7_private.derived_release_bundle_v39','SELECT') AS can_read_any,has_any_column_privilege(current_user,'phase7_private.derived_release_bundle_v39','INSERT') AS can_write_any,has_any_column_privilege(current_user,'phase7_private.derived_release_bundle_v39','UPDATE') AS can_update,has_any_column_privilege(current_user,'phase7_private.derived_release_bundle_v39','REFERENCES') AS can_reference,has_table_privilege(current_user,'phase7_private.derived_release_bundle_v39','DELETE,TRUNCATE,TRIGGER') AS can_mutate";
 const from=" FROM pg_roles r WHERE r.rolname=current_user";
 const sql=catalog===undefined?"SELECT clock_timestamp() AS db_clock,"+fields+from:
  "WITH checked AS MATERIALIZED (SELECT "+fields+shape+from+") SELECT clock_timestamp() AS db_clock,checked.* FROM checked";
 const q=(catalog===undefined?await c.query(sql):await c.query(sql,[catalog.name,catalog.expression])).rows;
 need(q.length===1&&q[0].actor===expected&&q[0].login===expected&&q[0].ro===(readOnly?"on":"off")&&q[0].db==="neondb"&&q[0].replica===false&&q[0].rolsuper===false&&q[0].rolcreaterole===false&&q[0].rolcreatedb===false&&q[0].rolbypassrls===false&&q[0].rolreplication===false&&q[0].member===false&&q[0].can_use===true&&q[0].can_create===false&&q[0].can_read===readOnly&&q[0].can_read_any===readOnly&&q[0].can_write===!readOnly&&q[0].can_write_any===!readOnly&&q[0].can_update===false&&q[0].can_reference===false&&q[0].can_mutate===false,"restricted-actor");
 need(q[0].db_clock instanceof Date&&Number.isFinite(q[0].db_clock.getTime())&&q[0].db_clock.getTime()<Date.parse(expiryUtc),"database-research-expired");
 if(catalog!==undefined)need(q[0].exact_constraint===true,"exact-installed-shape");
 return q[0].db_clock as Date;
}
function roles(a:Actor){need(roleName(a.writerRole)&&roleName(a.readerRole)&&a.writerRole!==a.readerRole,"distinct-roles")}
/** F048/S008: one acknowledged rollback per preflight/read, including
 * uncertain BEGIN. Never return a success or recycle an uncertain client. */
async function withBundleRollback<T>(pool:Pool,begin:string,read:(c:import("pg").PoolClient)=>Promise<T>):Promise<T>{
 const c=await pool.connect();let discard=false;
 try{await c.query(begin);return await read(c);}
 finally{
  try{await c.query("ROLLBACK");}catch{discard=true;fail("rollback-unacknowledged");}
  finally{c.release(discard);}
 }
}
/** Inspect real grants without inserting anything. Writer transaction rolls
 * back; independent readback actor is separately read-only. */
export async function preflightPhase7DurableBundleActors(writer:Pool,reader:Pool,contract:Phase7DerivedReleaseContract,a:Actor){
 roles(a);need(writer!==reader,"distinct-connections");
 for(const [pool,expected,ro] of [[writer,a.writerRole,false],[reader,a.readerRole,true]] as const){
  await withBundleRollback(pool,ro?"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY":"BEGIN",async c=>{
   await c.query("SET LOCAL statement_timeout='12000ms'");
   await assertPhase7DerivedStorageActor(c,expected,ro,contract.researchExpiryUtc);
  });
 }
}
async function independentReadback(reader:Pool,v:Verified,a:Actor,allowAbsent=false):Promise<"EXACT"|"ABSENT">{
 return withBundleRollback(reader,"BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY",async c=>{
  await c.query("SET LOCAL statement_timeout=\u002760000ms\u0027");await assertPhase7DerivedStorageActor(c,a.readerRole,true,v.researchExpiryUtc);
  const q=(await c.query("SELECT bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes FROM "+RECORD+" WHERE packet_id=$1",[v.packetId])).rows;
  if(q.length===0&&allowAbsent)return "ABSENT";
  need(q.length===1&&q[0].bundle_sha256===v.bundleSha256&&q[0].approval_sha256===v.approvalSha256&&q[0].row_count===v.rowCount&&new Date(q[0].research_expiry_utc).toISOString()===v.researchExpiryUtc&&Buffer.isBuffer(q[0].payload_bytes)&&q[0].payload_bytes.equals(Buffer.from(v.bytes)),"independent-exact-readback");
  await assertPhase7DerivedStorageActor(c,a.readerRole,true,v.researchExpiryUtc);
  return "EXACT";
 });
}
/** Production grants/installation deliberately absent. No retry on unknown
 * commit; caller must reconcile same frozen bundle on independent reader.
 * The evidence booleans/hash checks are mechanical, not authentication of law
 * or of upstream source observations. */
export async function writeReviewedPhase7DurableBundle(writer:Pool,reader:Pool,contract:Phase7DerivedReleaseContract,bundle:Phase7DurableDerivedBundle,approval:Phase7DurableBundleApproval,a:Actor,now:Date){
 roles(a);need(writer!==reader,"distinct-connections");
 return writeVerifiedPhase7DurableBundle(writer,reader,validateDurableDerivedBundle(contract,bundle,approval,now),a);
}
/** Internal only: the verified snapshot is the exact immutable string and
 * primitive commitments returned by this invocation's validator. Never
 * re-read caller-owned objects after the awaited independent existence read. */
async function writeVerifiedPhase7DurableBundle(writer:Pool,reader:Pool,v:Verified,a:Actor){
 const c=await writer.connect();let commitAttempted=false,commitAck=false,discard=false;
 try{
  await c.query("BEGIN");await c.query("SET LOCAL statement_timeout=\u002760000ms\u0027");await assertPhase7DerivedStorageActor(c,a.writerRole,false,v.researchExpiryUtc);
  const r=await c.query("INSERT INTO "+RECORD+"(packet_id,bundle_sha256,approval_sha256,row_count,research_expiry_utc,payload_bytes) VALUES($1,$2,$3,$4,$5,$6)",[v.packetId,v.bundleSha256,v.approvalSha256,v.rowCount,v.researchExpiryUtc,Buffer.from(v.bytes)]);
  need(r.rowCount===1,"insert-count");
  await assertPhase7DerivedStorageActor(c,a.writerRole,false,v.researchExpiryUtc);
  commitAttempted=true;await c.query("COMMIT");commitAck=true;
 }catch(e){
  if(commitAttempted)fail("commit-unknown-reconcile-no-replay");
  try{await c.query("ROLLBACK");}catch{discard=true;fail("rollback-unacknowledged");}
  throw e;
 }finally{c.release(discard||commitAttempted&&!commitAck);}
 try{await independentReadback(reader,v,a)}catch{fail("committed-readback-unverified-reconcile-no-replay")}
 return {status:"DERIVED_BUNDLE_DURABLE_INDEPENDENT_READBACK",packetId:v.packetId,bundleSha256:v.bundleSha256,rowCount:v.rowCount,providerCalls:0,sourceMappingPersisted:false,phase6PaidGo:false};
}
export async function reconcileReviewedPhase7DurableBundle(reader:Pool,contract:Phase7DerivedReleaseContract,bundle:Phase7DurableDerivedBundle,approval:Phase7DurableBundleApproval,a:Actor,now:Date){
 roles(a);const v=validateDurableDerivedBundle(contract,bundle,approval,now);await independentReadback(reader,v,a);
 return {status:"DERIVED_BUNDLE_EXACT_READBACK_NO_REPLAY",packetId:v.packetId,bundleSha256:v.bundleSha256,rowCount:v.rowCount,databaseWrites:0,phase6PaidGo:false};
}

/** Exact restart-safe group settlement. Read before writing, and never
 * repeat an INSERT after an unknown result. The independent reader must
 * distinguish actual absence from connection/permission/byte conflicts.
 * This accepts only the same complete approved bytes and never a new GET. */
export async function persistOrReconcileReviewedPhase7Bundle(writer:Pool,reader:Pool,contract:Phase7DerivedReleaseContract,bundle:Phase7DurableDerivedBundle,approval:Phase7DurableBundleApproval,a:Actor,now:Date){
 roles(a);need(writer!==reader,"distinct-connections");
 const v=validateDurableDerivedBundle(contract,bundle,approval,now);
 const existing=await independentReadback(reader,v,a,true);
 const reconciled=()=>({status:"DERIVED_BUNDLE_EXACT_READBACK_NO_REPLAY" as const,packetId:v.packetId,bundleSha256:v.bundleSha256,rowCount:v.rowCount,databaseWrites:0,providerCalls:0,sourceMappingPersisted:false,phase6PaidGo:false});
 if(existing==="EXACT")return reconciled();
 try{return await writeVerifiedPhase7DurableBundle(writer,reader,v,a);}
 catch(e){
  // One read-only reconciliation after conflict/unknown commit. If absent,
  // mismatched, expired or unreadable, retain the original HOLD; no retry.
  try{if(await independentReadback(reader,v,a)==="EXACT")return reconciled();}catch{/* no replay */}
  throw e;
 }
}
