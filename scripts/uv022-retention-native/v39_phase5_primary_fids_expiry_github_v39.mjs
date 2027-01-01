/** STOP-default, GitHub-only primary FIDS expiry candidate.
 * Uses the existing five-column metadata reader and a proposed function-only
 * distinct writer. No owner URL, provider credentials, object SDK, or direct
 * table grants. V0103 must separately be installed and exact ACLs approved.
 */
import pg from "pg";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {TLSSocket,checkServerIdentity} from "node:tls";
import {runP6PrivateEpochExpiryCore,P6_PRIVATE_METADATA_PROFILE} from "./v39_phase6_private_epoch_expiry_runtime_v39.mjs";
import {RETENTION_READER_REQUIRED_COLUMNS} from "./v39_phase5_retention_metadata_private_readonly_sentinel_v39.mjs";

export const P5_PRIMARY_WRITER="phase5_primary_fids_expiry_prod20261116";
export const P5_PRIMARY_READER="phase5_retention_reader_prod20261114";
export const P5_PRIMARY_APPLY="APPLY_REVIEWED_PRIMARY_FIDS_EXPIRY_ONLY_NO_PROVIDER";
export const P5_PRIMARY_SQL="migrations/staged/V0103__phase5_bounded_primary_fids_expiry_inert_v39.sql";
export const P5_PRIMARY_MARGIN_SQL="migrations/staged/V0107__phase5_verified_future_post_primary_expiry_margin_v39.sql";
export const P5_PRIMARY_MARGIN_PROFILE="V0107_VERIFIED_FUTURE_POST_23H_MARGIN";
export function primaryDeadlineSqlForFunction(name,profile="V0103"){
 if(!["V0103",P5_PRIMARY_MARGIN_PROFILE].includes(profile))HOLD("UNKNOWN_PRIMARY_DEADLINE_PROFILE");
 return profile===P5_PRIMARY_MARGIN_PROFILE&&["status","sweep"].includes(name)?P5_PRIMARY_MARGIN_SQL:P5_PRIMARY_SQL;
}
const F="phase5_primary_fids_expiry_";
const PREFIX="P5-PRIMARY-FIDS-SWEEP-";
const RUN=new RegExp("^"+PREFIX+"[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$");
const BATCH=32, MAX_BATCHES=8;
const REPO="HKcode22/ReplitTranvr", BLOB="clean.provider_content_blob_ref";
const HOLD=x=>{throw Error("HOLD_P5_PRIMARY_FIDS_EXPIRY_"+x);};
const n=x=>Number.isSafeInteger(x)&&x>=0;
const hash=x=>createHash("sha256").update(x).digest("hex");
const defs=Object.freeze([
 {name:"status",args:"",result:"jsonb",vol:"s",lock:false,actor:"reader"},
 {name:"receipt",args:"text",result:"jsonb",vol:"s",lock:false,actor:"reader"},
 {name:"sweep",args:"integer",result:"jsonb",vol:"v",lock:true,actor:"writer"},
 {name:"stop",args:"text",result:"boolean",vol:"v",lock:true,actor:"writer"}
]);
const PRIVATE_F="phase6_private_epoch_expiry_";
export const P6_PRIVATE_EXPIRY_SQL="migrations/staged/V0105__phase6_bounded_private_epoch_expiry_inert_v39.sql";
export const P6_PRIVATE_METADATA_SQL="migrations/staged/V0108__phase6_private_operational_metadata_expiry_class_v39.sql";
// V0133 replaces only the status function, to count a lane readback that names a
// derived input as digest-only metadata. Its sweep is still V0108's.
export const P6_PRIVATE_DERIVED_PROFILE="V0133_DERIVED_PROOF_METADATA";
export const P6_PRIVATE_DERIVED_SQL="migrations/staged/V0133__phase6_private_derived_proof_metadata_class_v39.sql";
export function privateExpiryStatusSql(profile){
 if(profile==="V0105")return P6_PRIVATE_EXPIRY_SQL;
 if(profile===P6_PRIVATE_METADATA_PROFILE)return P6_PRIVATE_METADATA_SQL;
 if(profile===P6_PRIVATE_DERIVED_PROFILE)return P6_PRIVATE_DERIVED_SQL;
 HOLD("UNKNOWN_PRIVATE_DEADLINE_PROFILE");
}
export const P6_PRIVATE_EXPIRY_APPLY="APPLY_REVIEWED_PRIVATE_EPOCH_EXPIRY_ONLY_NO_PROVIDER";
const privateDefs=Object.freeze([
 {name:"status",args:"text",result:"jsonb",vol:"s",lock:false,actor:"reader",privateExpiry:true},
 {name:"receipt",args:"text, text",result:"jsonb",vol:"s",lock:false,actor:"reader",privateExpiry:true},
 {name:"sweep",args:"text, integer",result:"jsonb",vol:"v",lock:true,actor:"writer",privateExpiry:true},
 {name:"stop",args:"text",result:"boolean",vol:"v",lock:true,actor:"writer",privateExpiry:true}
]);
const fn=d=>(d.privateExpiry?PRIVATE_F:F)+d.name+"_v39";
export function admitP6PrivateExpiryExtension(env,primaryApply){
 const mode=env.P6_PRIVATE_EPOCH_EXPIRY_MODE||"OFF";
 const manifest=env.P6_PRIVATE_EPOCH_EXPIRY_MANIFEST_SHA256||"";
 const approval=env.P6_PRIVATE_EPOCH_EXPIRY_APPROVAL||"";
 const profile=env.P6_PRIVATE_EPOCH_DEADLINE_PROFILE||"V0105";
 privateExpiryStatusSql(profile);
 if(mode==="OFF"){
  if(manifest||approval)HOLD("PRIVATE_EXTENSION_OFF_CONFIG_DRIFT");
  return {enabled:false,apply:false};
 }
 if(mode==="COMMISSION_VERIFY_ONLY"){
  if(manifest||approval)HOLD("PRIVATE_TRANSITION_CONFIG_DRIFT");
  return {enabled:false,commission:true,apply:false,...(profile==="V0105"?{}:{privateDeadlineProfile:profile})};
 }
 if(!["VERIFY_ONLY","APPLY_DUE_ONLY"].includes(mode)||!/^[a-f0-9]{64}$/.test(manifest)||
    (approval&&approval!==P6_PRIVATE_EXPIRY_APPLY)||
    (mode==="APPLY_DUE_ONLY"&&approval!==P6_PRIVATE_EXPIRY_APPLY))
  HOLD("PRIVATE_EXTENSION_EXACT_SCOPE_REQUIRED");
 return {enabled:true,apply:primaryApply===true&&mode==="APPLY_DUE_ONLY",manifest,...(profile==="V0105"?{}:{privateDeadlineProfile:profile})};
}
const disposable=()=>process.env.GITHUB_ACTIONS==="true"&&
 process.env.V39_P5_PRIMARY_FIDS_DISPOSABLE_PG16==="1"&&
 process.env.DATABASE_URL==="postgresql://postgres:postgres@localhost:5432/neondb?sslmode=disable";
function scopedUrl(raw,role){
 try{
  const u=new URL(raw??"");
  if(!["postgres:","postgresql:"].includes(u.protocol)||decodeURIComponent(u.username)!==role||
     !u.password||u.pathname!=="/neondb"||!u.hostname.endsWith(".neon.tech")||u.hash||
     !["require","verify-full"].includes(u.searchParams.get("sslmode"))||
     [...u.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k)))
   HOLD("SCOPED_TLS_CONNECTION_REQUIRED");
  u.searchParams.set("sslmode","verify-full");
  return {url:u.toString(),endpoint:u.host.toLowerCase()+u.pathname};
 }catch{HOLD("SCOPED_TLS_CONNECTION_REQUIRED");}
}
export function admitP5PrimaryExpiryGithub(env){
 const mode=env.P5_PRIMARY_FIDS_EXPIRY_MODE,sha=env.GITHUB_SHA??"";
 if(env.GITHUB_ACTIONS!=="true"||env.GITHUB_REPOSITORY!==REPO||env.GITHUB_REF!=="refs/heads/main"||
   !["schedule","workflow_dispatch"].includes(env.GITHUB_EVENT_NAME)||env.GITHUB_RUN_ATTEMPT!=="1"||
   !/^[1-9][0-9]*$/.test(env.GITHUB_RUN_ID??"")||!/^[a-f0-9]{40}$/.test(sha)||
   env.P5_PRIMARY_FIDS_EXPIRY_APPROVED_MAIN_SHA!==sha||!["VERIFY_ONLY","APPLY_DUE_ONLY"].includes(mode)||
   env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0"||env.V39_PHASE6_OWNER_APPROVED!=="0"||
   env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
   ["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY","RAPIDAPI_KEY","AERODATABOX_WEBHOOK_SECRET",
    "V39_P5_SOURCE_DATABASE_URL","P5_V39_PRE_DATABASE_URL","P6_PRIVATE_PUBLISHER_DATABASE_URL",
    "P5_RECURRING_EXPIRY_WRITER_URL"].some(k=>env[k]))HOLD("EXACT_NONPAID_MAIN_SCOPE_REQUIRED");
 if(mode==="APPLY_DUE_ONLY"&&(env.P5_PRIMARY_FIDS_EXPIRY_APPROVAL!==P5_PRIMARY_APPLY||
   env.P5_PRIMARY_FIDS_EXPIRY_ENABLED!=="true"))HOLD("SEPARATE_APPLY_APPROVAL_REQUIRED");
 const backup=env.P5_PRIMARY_FIDS_BACKSTOP_REQUEST??"0";
 if(!["0","1"].includes(backup)||backup==="1"&&(env.GITHUB_EVENT_NAME!=="workflow_dispatch"||mode!=="APPLY_DUE_ONLY"||
    env.P5_PRIMARY_FIDS_BACKSTOP_ENABLED!=="true"||env.P6_PRIVATE_EPOCH_EXPIRY_MODE!=="COMMISSION_VERIFY_ONLY"||
    env.P6_PRIVATE_EPOCH_EXPIRY_MANIFEST_SHA256||env.P6_PRIVATE_EPOCH_EXPIRY_APPROVAL))HOLD("BACKSTOP_PRIMARY_ONLY_SCOPE");
 // Preserve the prior PRIMARY-ONLY wake; full retention has separate approval.
 const full=env.P6_FULL_RETENTION_BACKSTOP_REQUEST??"0";
 if(!["0","1"].includes(full)||full==="1"&&(backup!=="0"||env.GITHUB_EVENT_NAME!=="workflow_dispatch"||mode!=="APPLY_DUE_ONLY"||
  env.P5_PRIMARY_FIDS_BACKSTOP_ENABLED!=="true"||env.P6_FULL_RETENTION_BACKSTOP_ENABLED!=="true"||
  env.P6_PRIVATE_EPOCH_EXPIRY_MODE!=="APPLY_DUE_ONLY"||env.P6_PRIVATE_EPOCH_EXPIRY_APPROVAL!==P6_PRIVATE_EXPIRY_APPLY||
  !/^[a-f0-9]{64}$/.test(env.P6_PRIVATE_EPOCH_EXPIRY_MANIFEST_SHA256??"")))HOLD("FULL_RETENTION_BACKSTOP_SEPARATE_SCOPE");
 const w=scopedUrl(env.P5_PRIMARY_FIDS_SWEEP_DATABASE_URL,P5_PRIMARY_WRITER);
 const r=scopedUrl(env.P5_RETENTION_READER_DATABASE_URL,P5_PRIMARY_READER);
 if(w.endpoint!==r.endpoint||hash(w.endpoint)!==env.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256)
   HOLD("EXACT_SAME_EXISTING_ENDPOINT_REQUIRED");
 return {apply:mode==="APPLY_DUE_ONLY",writerUrl:w.url,readerUrl:r.url,sha,
  primaryDeadlineProfile:(()=>{const p=env.P5_PRIMARY_FIDS_DEADLINE_PROFILE||"V0103";primaryDeadlineSqlForFunction("status",p);return p})(),
  privateExpiry:admitP6PrivateExpiryExtension(env,mode==="APPLY_DUE_ONLY")};
}
function verifyTls(c){
 const stream=c.connection?.stream,host=c.connectionParameters?.host;
 if(!(stream instanceof TLSSocket)||stream.authorized!==true||stream.encrypted!==true||
    !["TLSv1.2","TLSv1.3"].includes(stream.getProtocol()??"")||
    !host||!stream.getPeerCertificate()||checkServerIdentity(host,stream.getPeerCertificate())!==undefined)
   HOLD("ACTUAL_TLS_VERIFICATION_FAILED");
}
// Shared read-only lifecycle for the active primary retention verifier
// and committed-receipt reads. Even a lost BEGIN acknowledgement requires
// cleanup. Never return a successful result after an uncertain rollback.
export async function withPrimaryExpiryReadSnapshot(c,read,rollbackReason="READONLY_ROLLBACK_UNKNOWN"){
 try{
  await c.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await c.query("SET LOCAL statement_timeout='12000ms'");
  return await read();
 }finally{
  try{await c.query("ROLLBACK");}catch{HOLD(rollbackReason);}
 }
}
// pg removes its idle error listener while a client is checked out. Keep
// one redacted fault observation for the lifetime of each production pool;
// neither an idle nor an active socket failure may become a green run.
// Do not retry a sweep. Existing COMMIT/receipt/STOP reconciliation remains
// responsible for any mutation already attempted.
export function trackPrimaryExpiryConnectionFaults(...pools){
 let failed=false;
 const mark=()=>{failed=true;};
 for(const pool of pools){
  pool.on("connect",client=>client.on("error",mark));
  pool.on("error",mark);
 }
 return ()=>{if(failed)HOLD("CONNECTION_LOST_NO_REPLAY");};
}
async function withCheckedExpiryClient(pool,read){
 const c=await pool.connect();let failure;
 try{return await read(c);}
 catch(e){failure=new Error("PRIMARY_EXPIRY_CHECKED_CONNECTION_NOT_REUSABLE");throw e;}
 finally{c.release(failure);}
}
/** Review actual production function definitions and all granted authority.
 * Disposable bypass of TLS/role names strictly gated on test-only URL.
 */
export async function verifyP5PrimaryExpiryActor(c,actor,{test=false,role,owner="neondb_owner",writerRole=P5_PRIMARY_WRITER,readerRole=P5_PRIMARY_READER,privateExpiry=false,privateCommission=false,primaryDeadlineProfile="V0103",privateDeadlineProfile="V0105"}={}){
 if(!["writer","reader"].includes(actor)||typeof privateExpiry!=="boolean"||typeof privateCommission!=="boolean"||privateExpiry&&privateCommission||test&&!disposable())HOLD("ACTOR_TEST_SCOPE");
 const expected=test?role:actor==="writer"?P5_PRIMARY_WRITER:P5_PRIMARY_READER;
 if(!test){owner="neondb_owner";writerRole=P5_PRIMARY_WRITER;readerRole=P5_PRIMARY_READER;verifyTls(c);}
 return withPrimaryExpiryReadSnapshot(c,async()=>{
  const a=(await c.query(`SELECT current_database() db,current_user actor,session_user login,
    current_setting('server_version_num')::int version,current_setting('transaction_read_only') ro,
    pg_is_in_recovery() replica,r.rolcanlogin,r.rolsuper,r.rolcreatedb,r.rolcreaterole,r.rolreplication,
    r.rolbypassrls,r.rolinherit,EXISTS(SELECT 1 FROM pg_auth_members m WHERE m.member=r.oid) member,
    has_schema_privilege(current_user,'clean','USAGE') usage,
    has_schema_privilege(current_user,'clean','CREATE') schema_create,
    has_database_privilege(current_user,current_database(),'CREATE') db_create
    FROM pg_roles r WHERE r.rolname=current_user`)).rows[0];
  if(!a||a.db!=="neondb"||a.actor!==expected||a.login!==expected||a.version<160000||a.version>=170000||
    a.ro!=="on"||a.replica!==false||a.rolcanlogin!==true||a.usage!==true||
    [a.rolsuper,a.rolcreatedb,a.rolcreaterole,a.rolreplication,a.rolbypassrls,a.rolinherit,a.member,a.schema_create,a.db_create].some(v=>v!==false))
    HOLD("UNEXPECTED_ACTOR_OR_DB");
  primaryDeadlineSqlForFunction("status",primaryDeadlineProfile);
  const extensionSrc=privateExpiry||privateCommission?readFileSync(P6_PRIVATE_EXPIRY_SQL,"utf8"):"";
  const privateStatusSrc=privateExpiry||privateCommission?readFileSync(privateExpiryStatusSql(privateDeadlineProfile),"utf8"):"";
  const activeDefs=privateExpiry||privateCommission?[...defs,...privateDefs]:defs;
  const rows=(await c.query(`SELECT p.proname name,oidvectortypes(p.proargtypes) args,
    pg_get_function_result(p.oid) result,p.provolatile vol,p.prosecdef definer,p.prosrc body,p.proconfig config,
    pg_get_userbyid(p.proowner) owner,has_function_privilege(current_user,p.oid,'EXECUTE') allowed,
    EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
      WHERE a.grantee=0 AND a.privilege_type='EXECUTE') public_exec,
    coalesce((SELECT jsonb_agg(jsonb_build_object('role',pg_get_userbyid(a.grantee),'grantable',a.is_grantable)
       ORDER BY pg_get_userbyid(a.grantee))
      FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
      WHERE a.grantee<>p.proowner AND a.privilege_type='EXECUTE'),'[]'::jsonb) delegated
    FROM pg_proc p JOIN pg_namespace s ON s.oid=p.pronamespace
    WHERE s.nspname='clean' AND p.proname=ANY($1::text[])`,[activeDefs.map(fn)])).rows;
  // In explicit non-private-mutating commissioning mode alone, allow the
  // exact whole extension absent, installed owner-only, or granted to the
  // two existing actors exactly. No arbitrary fallback on a verifier error.
  const privateRows=rows.filter(q=>privateDefs.some(d=>fn(d)===q.name));
  let privateState=privateExpiry?"GRANTED":"OFF";
  if(privateCommission){
   if(privateRows.length===0)privateState="ABSENT";
   else if(privateRows.length===4&&privateRows.every(q=>Array.isArray(q.delegated)&&q.delegated.length===0))privateState="INERT";
   else if(privateRows.length===4)privateState="GRANTED";
   else HOLD("PRIVATE_TRANSITION_PARTIAL_FUNCTIONS");
  }
  const checkedDefs=privateCommission&&privateState==="ABSENT"?defs:activeDefs;
  if(rows.length!==checkedDefs.length)HOLD("EXACT_FUNCTION_SET_MISSING");
  const callable=d=>!d.privateExpiry||privateState==="GRANTED";
  for(const d of checkedDefs){
   const q=rows.find(q=>q.name===fn(d));
   const m=(d.privateExpiry?(d.name==="sweep"&&privateDeadlineProfile===P6_PRIVATE_DERIVED_PROFILE?readFileSync(P6_PRIVATE_METADATA_SQL,"utf8"):["status","sweep"].includes(d.name)?privateStatusSrc:extensionSrc):readFileSync(primaryDeadlineSqlForFunction(d.name,primaryDeadlineProfile),"utf8")).match(new RegExp("AS \\$"+d.name+"\\$([\\s\\S]*?)\\$"+d.name+"\\$;"));
   // Under the V0133 profile the status function may still be V0108's until the
   // owner runs V0133. Both are reviewed bodies with the same answer shape.
   const pending=d.name==="status"&&d.privateExpiry&&privateDeadlineProfile===P6_PRIVATE_DERIVED_PROFILE?
     readFileSync(P6_PRIVATE_METADATA_SQL,"utf8").match(/AS \$status\$([\s\S]*?)\$status\$;/)?.[1]:undefined;
   const config=["search_path=pg_catalog, pg_temp",...(d.lock?["lock_timeout=3s"]:[])].sort();
   if(!m||!q||q.args!==d.args||q.result!==d.result||q.vol!==d.vol||q.definer!==true||
     q.owner!==owner||(q.body!==m[1]&&(pending===undefined||q.body!==pending))||!Array.isArray(q.config)||
     JSON.stringify([...q.config].sort())!==JSON.stringify(config)||q.public_exec!==false||
     q.allowed!==(callable(d)&&actor===d.actor)||JSON.stringify(q.delegated)!==JSON.stringify(callable(d)?[{role:d.actor==="writer"?writerRole:readerRole,grantable:false}]:[]))HOLD("EXACT_FUNCTION_BODY_OR_GRANT_DRIFT");
  }
  // No extra application table/column/sequence privileges. Reader keeps
  // precisely its already commissioned five blob metadata columns.
  const broad=(await c.query(`SELECT count(*)::int n FROM pg_class t JOIN pg_namespace s ON s.oid=t.relnamespace
    WHERE s.nspname IN ('clean','phase6_private','public') AND t.relkind IN ('r','p','v','m','f')
    AND (has_table_privilege(current_user,t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
     OR ((NOT $1::boolean OR t.oid<>'clean.provider_content_blob_ref'::regclass)
      AND has_any_column_privilege(current_user,t.oid,'SELECT,INSERT,UPDATE,REFERENCES')))`,[actor==="reader"])).rows[0];
  if(broad?.n!==0)HOLD("UNRELATED_TABLE_OR_COLUMN_GRANT");
  if(actor==="reader"){
   const cols=(await c.query(`SELECT a.attname name,has_column_privilege(current_user,a.attrelid,a.attnum,'SELECT') sel,
     has_column_privilege(current_user,a.attrelid,a.attnum,'INSERT,UPDATE,REFERENCES') other
     FROM pg_attribute a WHERE a.attrelid=$1::regclass AND a.attnum>0 AND NOT a.attisdropped`,[BLOB])).rows;
   if(cols.filter(q=>q.sel).length!==5||cols.some(q=>q.sel!==RETENTION_READER_REQUIRED_COLUMNS.includes(q.name)||q.other!==false))
    HOLD("EXISTING_FIVE_COLUMN_READER_DRIFT");
  }
  const extra=(await c.query(`SELECT count(*)::int n FROM pg_proc p JOIN pg_namespace s ON s.oid=p.pronamespace
    WHERE s.nspname IN ('clean','phase6_private','public') AND p.prosecdef
     AND p.prorettype<>'trigger'::regtype AND has_function_privilege(current_user,p.oid,'EXECUTE')
     AND NOT(s.nspname='clean' AND p.proname=ANY($1::text[]))`,[checkedDefs.filter(d=>callable(d)&&d.actor===actor).map(fn)])).rows[0];
  const seq=(await c.query(`SELECT count(*)::int n FROM pg_class t JOIN pg_namespace s ON s.oid=t.relnamespace
    WHERE t.relkind='S' AND s.nspname IN ('clean','phase6_private','public')
     AND has_sequence_privilege(current_user,t.oid,'USAGE,SELECT,UPDATE')`)).rows[0];
  if(extra?.n!==0||seq?.n!==0)HOLD("EXCESS_DEFINER_OR_SEQUENCE_AUTHORITY");
  return privateCommission?privateState:true;
 },"ACTOR_PREFLIGHT_ROLLBACK_UNKNOWN");
}
const STATUS_KEYS=["liveOriginals","eligibleOriginals","hardDueOriginals","eligibleNextHour","hardDueNextHour","unboundLiveOriginals","markedExpiredPayloadPresent","unlinkedUnexpiredPopulation","unexpiredPopulationWithoutLiveOriginal"];
function checkStatus(v){
 if(!v||v.schema!=="v39.phase5.primary-fids-expiry-status.v1"||STATUS_KEYS.some(k=>!n(v[k]))||
    v.hardDueOriginals>v.eligibleOriginals||v.eligibleOriginals>v.liveOriginals||
    v.unboundLiveOriginals>v.liveOriginals||typeof v.deletionStopUnresolved!=="boolean"||
    v.providerCalls!==0||v.databaseWrites!==0||v.phase6PaidGo!==false||
    v.completeRetentionDeploymentVerified!==false||v.backupOrPitrVerified!==false||
    !Number.isFinite(Date.parse(v.observedAtUtc)))HOLD("INVALID_PRIMARY_STATUS");
 return {schema:v.schema,observedAtUtc:new Date(v.observedAtUtc).toISOString(),...Object.fromEntries(STATUS_KEYS.map(k=>[k,v[k]])),deletionStopUnresolved:v.deletionStopUnresolved,providerCalls:0,databaseWrites:0,backupOrPitrVerified:false,completeRetentionDeploymentVerified:false,phase6PaidGo:false};
}
const bad=s=>s.markedExpiredPayloadPresent||s.unlinkedUnexpiredPopulation||s.unexpiredPopulationWithoutLiveOriginal;
async function readOnly(pool,sql,args=[]){
 return withCheckedExpiryClient(pool,c=>withPrimaryExpiryReadSnapshot(c,async()=>{
  const result=await c.query(sql,args);
  if(result.rows.length!==1)HOLD("NO_UNIQUE_READBACK");
  return result.rows[0].v;
 }));
}
const status=p=>readOnly(p,"SELECT clean."+F+"status_v39() v").then(checkStatus);
function checkSweep(v,limit,deadlineProfile){
 if(!v||v.schema!=="v39.phase5.primary-fids-expiry-sweep.v1"||v.status!=="PRIMARY_FIDS_SWEEP_IN_TRANSACTION_NOT_COMMIT_PROOF"||
    !RUN.test(v.runId??"")||typeof v.observedAtUtc!=="string"||!Number.isFinite(Date.parse(v.observedAtUtc))||
    !["originalsCleared","populationCleared","tombstones","remainingEligibleAtCutoff","remainingHardDueAtCutoff"].every(k=>n(v[k]))||
    v.originalsCleared>limit||v.tombstones!==v.originalsCleared+v.populationCleared||
    v.remainingHardDueAtCutoff>v.remainingEligibleAtCutoff||v.providerCalls!==0||v.objectDeletions!==0||
    v.phase6PaidGo!==false||v.completeRetentionDeploymentVerified!==false||v.backupOrPitrVerified!==false)
  HOLD("INVALID_SWEEP_RECEIPT");
 const margin=deadlineProfile===P5_PRIMARY_MARGIN_PROFILE;
 if(margin&&(v.originalsCleared===0?v.earliestClearedHardDeadlineUtc!==null:typeof v.earliestClearedHardDeadlineUtc!=="string"||!Number.isFinite(Date.parse(v.earliestClearedHardDeadlineUtc))))HOLD("MISSING_CLEARED_HARD_DEADLINE");
 return {runId:v.runId,sweepObservedAtUtc:v.observedAtUtc,originalsCleared:v.originalsCleared,populationCleared:v.populationCleared,tombstones:v.tombstones,remainingEligibleAtCutoff:v.remainingEligibleAtCutoff,remainingHardDueAtCutoff:v.remainingHardDueAtCutoff,...(margin?{earliestClearedHardDeadlineUtc:v.earliestClearedHardDeadlineUtc}: {})};
}
async function verifyReceipt(reader,r){
 const v=await readOnly(reader,"SELECT clean."+F+"receipt_v39($1) v",[r.runId]);
 if(!v||v.schema!=="v39.phase5.primary-fids-expiry-receipt.v1"||v.runId!==r.runId||
    v.originalsCleared!==r.originalsCleared||v.populationCleared!==r.populationCleared||v.tombstones!==r.tombstones||
    v.nonemptyPrimaryReceiptVerified!==(r.tombstones>0)||v.providerCalls!==0||v.databaseWrites!==0||v.phase6PaidGo!==false)
   HOLD("INDEPENDENT_COMMITTED_RECEIPT_MISMATCH");
}
async function uncertainStop(writer,reader,runId){
 try{
  if((await writer.query("SELECT clean."+F+"stop_v39($1) v",[runId])).rows[0]?.v!==true||
    (await status(reader)).deletionStopUnresolved!==true)HOLD("UNCERTAINTY_STOP_UNVERIFIED");
 }catch{HOLD("UNCERTAINTY_STOP_UNVERIFIED_NO_REPLAY");}
 HOLD("UNCERTAINTY_STOP_RECORDED_NO_REPLAY");
}
async function oneSweep(writer,reader,limit,deadlineProfile,assertConnectionHealthy,priorObservedAtUtc){
 const c=await writer.connect();let batch,attempted=false,ack=false,poison=false;
 try{
  await c.query("BEGIN");
  await c.query("SET LOCAL statement_timeout='20000ms'");
  await c.query("SET LOCAL lock_timeout='3000ms'");
  assertConnectionHealthy();
  const z=await c.query("SELECT clean."+F+"sweep_v39($1) v",[limit]);
  batch=checkSweep(z.rows[0]?.v,limit,deadlineProfile);
  if(Date.parse(batch.sweepObservedAtUtc)<Date.parse(priorObservedAtUtc))HOLD("SWEEP_CLOCK_REGRESSED");
  assertConnectionHealthy();
  attempted=true;await c.query("COMMIT");ack=true;
 }catch(e){
  if(!attempted){try{await c.query("ROLLBACK");}catch{poison=true;}throw e;}
 }finally{c.release(poison||attempted&&!ack?new Error("PRIMARY_SWEEP_CONNECTION_OUTCOME_UNKNOWN"):undefined);}
 if(!batch)HOLD("MISSING_BATCH_RECEIPT");
 // Reconcile a lost COMMIT ACK by independent exact nonempty evidence,
 // not by calling the sweep again. A zero-work batch has no tombstones.
 try{
  if(!ack&&batch.tombstones===0)HOLD("ZERO_WORK_COMMIT_UNCERTAIN");
  await verifyReceipt(reader,batch);
 }catch{await uncertainStop(writer,reader,batch.runId);}
 return {...batch,commitAck:ack,independentReadback:true};
}
/** Reader statement time is AFTER the independent committed tombstone receipt.
 * This is a conservative upper bound on commit time; a late readback does not
 * prove a late commit, but it cannot certify the hard deadline either. */
export function primaryDeadlineUnprovenAfterSweep(receipt,readback){
 if(receipt.remainingHardDueAtCutoff>0||readback.hardDueOriginals>0)return true;
 if(receipt.originalsCleared===0||!Object.hasOwn(receipt,"earliestClearedHardDeadlineUtc"))return false;
 const deadline=Date.parse(receipt.earliestClearedHardDeadlineUtc),at=Date.parse(readback.observedAtUtc);
 return !Number.isFinite(deadline)||!Number.isFinite(at)||at>=deadline;
}
export async function runP5PrimaryExpiry({writer,reader,apply=false,verify=verifyP5PrimaryExpiryActor,verifyOptions={},limit=BATCH,maxBatches=MAX_BATCHES,assertConnectionHealthy=()=>{}}){
 if(writer===reader||typeof apply!=="boolean"||!n(limit)||limit<1||limit>BATCH||
    !n(maxBatches)||maxBatches<1||maxBatches>MAX_BATCHES)HOLD("RUNTIME_SCOPE");
 const deadlineProfile=verifyOptions.writer?.primaryDeadlineProfile??"V0103";
 if(deadlineProfile!==(verifyOptions.reader?.primaryDeadlineProfile??"V0103"))HOLD("PRIMARY_DEADLINE_PROFILE_MISMATCH");
 primaryDeadlineSqlForFunction("sweep",deadlineProfile);
 const states=[];
 for(const [pool,actor] of [[writer,"writer"],[reader,"reader"]]){
  states.push(await withCheckedExpiryClient(pool,c=>verify(c,actor,verifyOptions[actor])));
 }
 const transition=verifyOptions.writer?.privateCommission===true||verifyOptions.reader?.privateCommission===true;
 if(transition&&(!verifyOptions.writer?.privateCommission||!verifyOptions.reader?.privateCommission||
    !["ABSENT","INERT","GRANTED"].includes(states[0])||states[0]!==states[1]))
  HOLD("PRIVATE_TRANSITION_CHANGED_RECHECK_NO_PRIVATE_APPLY");
 const before=await status(reader);
 assertConnectionHealthy();
 const base={providerCalls:0,objectDeletions:0,backupOrPitrVerified:false,completeRetentionDeploymentVerified:false,phase6PaidGo:false,distinctDbActorsVerified:true,...(transition?{privateCommissionState:states[0]}:{})};
 if(!apply)return {status:"PRIMARY_FIDS_VERIFY_ONLY_NO_WRITES",before,...base,databaseWrites:0};
 if(before.deletionStopUnresolved||bad(before))HOLD("PRIMARY_STATUS_OR_DELETION_STOP_REVIEW_REQUIRED");
 const receipts=[];let current=before,deadlineEvidenceHold=before.hardDueOriginals>0;
 for(let i=0;i<maxBatches&&current.eligibleOriginals>0;i++){
  assertConnectionHealthy();
  const {sweepObservedAtUtc,...r}=await oneSweep(writer,reader,limit,deadlineProfile,assertConnectionHealthy,current.observedAtUtc);
  current=await status(reader);
  if(Date.parse(current.observedAtUtc)<Date.parse(sweepObservedAtUtc))HOLD("POST_SWEEP_READBACK_CLOCK_REGRESSED_NO_REPLAY");
  const unproven=primaryDeadlineUnprovenAfterSweep(r,current);
  deadlineEvidenceHold=deadlineEvidenceHold||unproven;
  // Keep the established external receipt shape for independent recovery.
  receipts.push({...r,readbackObservedAtUtc:current.observedAtUtc,deadlineEvidenceHold:unproven});
  if(bad(current)||current.deletionStopUnresolved)HOLD("PRIMARY_STATUS_AFTER_SWEEP_REVIEW_REQUIRED");
  if(r.originalsCleared===0){
   // A separate admitted cleanup can clear the original set before the
   // sweep obtains its lock. Fresh due work can appear after that empty
   // sweep. Use the existing batch budget only for a clean acknowledged
   // zero and a strictly newer status, never an uncertain prior mutation.
   const cleanZero=r.commitAck===true&&r.independentReadback===true&&
    r.populationCleared===0&&r.tombstones===0&&r.remainingEligibleAtCutoff===0&&r.remainingHardDueAtCutoff===0;
   if(!cleanZero||current.eligibleOriginals===0||Date.parse(current.observedAtUtc)<=Date.parse(sweepObservedAtUtc))break;
  }
 }
 return {...base,status:current.eligibleOriginals===0?"PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED":"PRIMARY_FIDS_ELIGIBLE_BACKLOG_REMAINS",
  before,after:current,receipts,deadlineEvidenceHold,databaseWritesPossible:receipts.some(x=>x.originalsCleared>0)};
}
/** A historical deadline miss is not itself an unresolved deletion STOP.
 * A separately authorized, fresh private due-only sweep can follow ONLY a
 * fully acknowledged, independently reconciled primary cleanup with a clean
 * final status. A separately accounted exhaustion of the full bounded
 * primary batch budget may also permit independent due-only private cleanup;
 * the remaining primary backlog and overall failure are retained. Unknown
 * outcome, shared STOP, scope/clock drift and incomplete accounting still hold. */
export function classifyP5PrimaryExpiryContinuation(result){
 const before=checkStatus(result?.before);
 const verifyOnly=result.status==="PRIMARY_FIDS_VERIFY_ONLY_NO_WRITES";
 const after=verifyOnly?before:checkStatus(result.after);
 const liveHold=before.deletionStopUnresolved||bad(before)>0||
  after.deletionStopUnresolved||bad(after)>0||
  (!verifyOnly&&(result.status!=="PRIMARY_FIDS_ELIGIBLE_AT_READBACK_CLEARED"||
   after.eligibleOriginals!==0||after.hardDueOriginals!==0||
   Date.parse(after.observedAtUtc)<Date.parse(before.observedAtUtc)));
 const historicalDeadlineHold=before.hardDueOriginals>0||result.deadlineEvidenceHold===true;
 const primaryHold=Boolean(liveHold||historicalDeadlineHold);
 const receipts=result.receipts;
 // Match independent recovery accounting before admitting the distinct
 // private scope. A zero batch is not deletion evidence: accept it only
 // after the original eligible inventory was independently accounted for.
 function reconciled(boundedBacklog=false){
  if(!Array.isArray(receipts)||receipts.length<1||receipts.length>MAX_BATCHES||
     before.unboundLiveOriginals!==0||after.unboundLiveOriginals!==0||
     (boundedBacklog&&receipts.length!==MAX_BATCHES))return false;
  const seen=new Set();let cleared=0,remaining=before.eligibleOriginals,
   previous=Date.parse(before.observedAtUtc),priorEmpty=false,late=before.hardDueOriginals>0;
  const final=Date.parse(after.observedAtUtc);
  for(const x of receipts){
   const at=Date.parse(x?.readbackObservedAtUtc);
   if(!RUN.test(x?.runId??"")||seen.has(x.runId)||x.commitAck!==true||x.independentReadback!==true||
      !n(x.originalsCleared)||x.originalsCleared>BATCH||!n(x.populationCleared)||
      x.tombstones!==x.originalsCleared+x.populationCleared||
      !n(x.remainingEligibleAtCutoff)||!n(x.remainingHardDueAtCutoff)||
      x.remainingHardDueAtCutoff>x.remainingEligibleAtCutoff||
      remaining>x.originalsCleared+x.remainingEligibleAtCutoff||
      !Number.isFinite(at)||at<previous||at>final||typeof x.deadlineEvidenceHold!=="boolean"||
      (x.remainingHardDueAtCutoff>0&&x.deadlineEvidenceHold!==true))return false;
   // For the narrower backlog case require every full-size batch and
   // exact conservation at each step. No empty/partial batch, inferred
   // concurrent retirement or unexplained new due work can expand scope.
   if(boundedBacklog&&(x.originalsCleared!==BATCH||
      remaining!==x.originalsCleared+x.remainingEligibleAtCutoff))return false;
   const empty=x.originalsCleared===0;
   if(empty){
    if(cleared===0||cleared<before.eligibleOriginals||remaining!==0||priorEmpty||at<=previous||
       x.populationCleared!==0||x.tombstones!==0||x.remainingEligibleAtCutoff!==0||
       x.remainingHardDueAtCutoff!==0||x.earliestClearedHardDeadlineUtc!==null||
       (x===receipts.at(-1)&&x.deadlineEvidenceHold))return false;
   }else if(priorEmpty&&at<=previous)return false;
   seen.add(x.runId);cleared+=x.originalsCleared;remaining=x.remainingEligibleAtCutoff;
   previous=at;priorEmpty=empty;late||=x.deadlineEvidenceHold;
  }
  const consistent=cleared>0&&before.liveOriginals-cleared===after.liveOriginals&&previous===final&&
   result.deadlineEvidenceHold===late;
  if(boundedBacklog)return consistent&&remaining>0&&remaining===after.eligibleOriginals&&
   cleared+remaining===before.eligibleOriginals&&
   receipts.at(-1).remainingHardDueAtCutoff===after.hardDueOriginals;
  return consistent&&cleared>=before.eligibleOriginals&&remaining===0&&
   receipts.at(-1).remainingHardDueAtCutoff===0;
 }
 const exactActors=result.distinctDbActorsVerified===true&&result.providerCalls===0&&
  result.phase6PaidGo===false&&result.databaseWritesPossible===true;
 const verifiedCleanup=!verifyOnly&&historicalDeadlineHold&&!liveHold&&exactActors&&reconciled();
 // A positively reconciled cap exhaustion is distinct from an uncertain
 // or shared STOP. The private sweep still acquires its original shared
 // deletion fence, checks active manifest and STOP, and independently
 // verifies its own due-only receipts. No paid route becomes eligible.
 const verifiedBoundedBacklog=!verifyOnly&&result.status==="PRIMARY_FIDS_ELIGIBLE_BACKLOG_REMAINS"&&
  !before.deletionStopUnresolved&&!after.deletionStopUnresolved&&!bad(before)&&!bad(after)&&
  Date.parse(after.observedAtUtc)>=Date.parse(before.observedAtUtc)&&after.eligibleOriginals>0&&
  exactActors&&reconciled(true);
 return {primaryHold,allowPrivate:!primaryHold||verifiedCleanup||verifiedBoundedBacklog,
  historicalDeadlineHoldRetained:primaryHold&&verifiedCleanup,
  ...(verifiedBoundedBacklog?{primaryBacklogRetained:true}:{})};
}
// Fixed diagnostics for actual V0103/V0105/V0107/V0108 refusal codes.
 // This never changes receipt schemas, DB state, deletion eligibility or replay.
const RETENTION_STAGES=new Set(["ADMISSION","PRIMARY_EXPIRY","PRIMARY_READBACK","PRIVATE_EXPIRY","PRIVATE_READBACK"]);
const RETENTION_DB_HOLDS=new Set([
 "P6_PRIVATE_EXPIRY_MANIFEST_MISMATCH",
 "P6_PRIVATE_EXPIRY_INVALID_SCOPE",
 "P6_PRIVATE_EXPIRY_STOP_LOCK_BUSY",
 "P6_PRIVATE_EXPIRY_ALREADY_ACTIVE",
 "P6_PRIVATE_EXPIRY_DELETION_STOP",
 "P6_PRIVATE_EXPIRY_CHAIN_DRIFT",
 "P6_PRIVATE_EXPIRY_LIVE_HEAD_WITH_EXPIRED_ANCESTOR",
 "P6_PRIVATE_EXPIRY_INDEX_COUNT",
 "P6_PRIVATE_EXPIRY_FENCE_OR_LIMIT",
 "P6_PRIVATE_EXPIRY_INVALID_RECEIPT",
 "P6_PRIVATE_EXPIRY_RECEIPT_SCOPE_DRIFT",
 "P6_PRIVATE_EXPIRY_HARD_COUNT",
 "P5_PRIMARY_FIDS_SWEEP_SCOPE_INVALID",
 "P5_PRIMARY_FIDS_SWEEP_ALREADY_ACTIVE",
 "P5_PRIMARY_FIDS_SWEEP_DELETION_STOP",
 "P5_PRIMARY_FIDS_SWEEP_POPULATION_SCOPE_DRIFT",
 "P5_PRIMARY_FIDS_SWEEP_PARENT_NOT_CLEARED",
 "P5_PRIMARY_FIDS_SWEEP_CHILD_NOT_CLEARED",
 "P5_PRIMARY_FIDS_SWEEP_TOMBSTONE_DRIFT"
]);
export function retentionRuntimeDiagnostic(stage,error){
 const safeStage=RETENTION_STAGES.has(stage)?stage:"UNKNOWN_STAGE";
 const code=error&&typeof error==="object"?error.code:undefined;
 const message=error instanceof Error?error.message:undefined;
 const matchingHold=code==="P0001"&&RETENTION_DB_HOLDS.has(message)&&
  ((safeStage==="PRIMARY_EXPIRY"&&message.startsWith("P5_PRIMARY_FIDS_SWEEP_"))||
   (safeStage==="PRIVATE_EXPIRY"&&message.startsWith("P6_PRIVATE_EXPIRY_")));
 const category=matchingHold?message:
  code==="55P03"?"DB_LOCK_UNAVAILABLE":code==="57014"?"DB_QUERY_CANCELLED_OR_TIMEOUT":
  code==="40001"?"DB_SERIALIZATION_CONFLICT":code==="40P01"?"DB_DEADLOCK":
  code==="42501"?"DB_PERMISSION_DENIED":typeof code==="string"&&/^08[A-Z0-9]{3}$/.test(code)?"DB_CONNECTION_FAILURE":
  ["ETIMEDOUT","ECONNRESET","ECONNREFUSED","EPIPE"].includes(code)?"TRANSPORT_FAILURE":
  "UNCLASSIFIED_REDACTED";
 return {stage:safeStage,category,commitOutcomeInferred:false,replayAuthorized:false};
}
async function main(onStage=()=>{}){
 onStage("ADMISSION");
 const a=admitP5PrimaryExpiryGithub(process.env);
 const config={max:1,connectionTimeoutMillis:8000,query_timeout:30000};
 const writer=new pg.Pool({...config,connectionString:a.writerUrl,application_name:"p5_fids_expiry_writer"});
 const reader=new pg.Pool({...config,connectionString:a.readerUrl,options:"-c default_transaction_read_only=on",application_name:"p5_fids_expiry_reader"});
 const assertConnectionHealthy=trackPrimaryExpiryConnectionFaults(writer,reader);
 try{
  const extension=a.privateExpiry;
  const actorOptions={primaryDeadlineProfile:a.primaryDeadlineProfile,privateDeadlineProfile:extension.privateDeadlineProfile??"V0105",...(extension.enabled?{privateExpiry:true}:extension.commission?{privateCommission:true}:{})};
  const verifyOptions={writer:actorOptions,reader:{...actorOptions}};
  onStage("PRIMARY_EXPIRY");
  const result=await runP5PrimaryExpiry({writer,reader,apply:a.apply,verifyOptions,assertConnectionHealthy});
  onStage("PRIMARY_READBACK");
  console.log(JSON.stringify({...result,reviewedMainSha:a.sha,primaryDeadlineProfile:a.primaryDeadlineProfile}));
  assertConnectionHealthy();
  const disposition=classifyP5PrimaryExpiryContinuation(result);
  if(disposition.primaryHold)process.exitCode=2;
  // Unknown outcome, live STOP or unaccounted backlog still blocks private
  // mutation. A positively reconciled deadline miss or full bounded-batch
  // exhaustion stays an overall failure while the distinct admitted private
  // due-only scope proceeds once. No subsequent paid admission is inferred.
  if(extension.enabled){
   if(!disposition.allowPrivate){console.log(JSON.stringify({status:"PRIVATE_EXPIRY_SKIPPED_PRIMARY_HOLD",providerCalls:0,phase6PaidGo:false}));}
   else{
    if(disposition.historicalDeadlineHoldRetained)console.log(JSON.stringify({status:"PRIMARY_DEADLINE_INCIDENT_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED",providerCalls:0,phase6PaidGo:false}));
    if(disposition.primaryBacklogRetained)console.log(JSON.stringify({status:"PRIMARY_BOUNDED_BACKLOG_RETAINED_PRIVATE_FRESH_DUE_ONLY_ALLOWED",providerCalls:0,phase6PaidGo:false}));
    onStage("PRIVATE_EXPIRY");
    const p=await runP6PrivateEpochExpiryCore({writer,reader,manifest:extension.manifest,apply:extension.apply,privateDeadlineProfile:extension.privateDeadlineProfile??"V0105",assertConnectionHealthy});
    onStage("PRIVATE_READBACK");
    console.log(JSON.stringify({...p,reviewedMainSha:a.sha}));
    assertConnectionHealthy();
    if(p.status==="PRIVATE_EXPIRY_BACKLOG_REMAINS"||p.before.deletionStopUnresolved||
       (p.deadlineDueObservedAtInitialRead||p.deadlineDueObservedAtReadback===true||p.deadlineDueObservedDuringSweep===true))process.exitCode=2;
   }
  }
 }finally{await Promise.all([writer.end().catch(()=>{}),reader.end().catch(()=>{})]);}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 let stage="ADMISSION";
 await main(next=>{stage=next;}).catch(e=>{
  const d=retentionRuntimeDiagnostic(stage,e);
  console.error("P6_RETENTION_DIAG "+d.stage+" "+d.category+" NO_REPLAY");
  const m=String(e?.message??"");
  console.error(/^HOLD_(?:P5_PRIMARY_FIDS_EXPIRY|P6_PRIVATE_EXPIRY_RUNTIME)_[A-Z0-9_]+$/.test(m)?m:"HOLD_P5_PRIMARY_FIDS_EXPIRY_REDACTED_NO_REPLAY");
  process.exitCode=2;
 });
}
