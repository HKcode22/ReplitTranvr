// C008/I244/T241: owner-only transaction core for an EXISTING independently
// approved signed ADS-B scope. No key generation, GitHub settings,
// role/grant changes, provider calls, activation, or automatic retries.
// Owner CLI uses supplied reviewed scope pins and two direct verify-full
// connections to the same existing Neon endpoint. No transport key needed.
// This is staged engineering, not a new review or collection authority.
import pg from "pg";
import {pathToFileURL} from "node:url";
import {checkServerIdentity} from "node:tls";
import {sameP6NeonDatabaseEndpoint} from "../server/lib/disruption/phase6SameNeonEndpoint_v39.ts";
import {verifyAdsbLiveScopeDocumentV39} from "./v39_phase6_adsb_live_worker_v39.mjs";
const hold=x=>{throw Error("HOLD_ADSB_DISABLED_SCOPE_STAGE_"+x);};
const one=r=>r?.rows?.length===1?r.rows[0]:hold("READBACK_SHAPE");
const iso=v=>{const d=v instanceof Date?v:new Date(v);if(v==null||!Number.isFinite(d.getTime()))hold("CLOCK");return d.toISOString();};
const scopeColumns="manifest_sha256,review_sha256,fids_rights_sha256,valid_from_utc,valid_until_utc,daily_max,area_ids,enabled";
const readSql="SELECT "+scopeColumns+" FROM phase6_private.adsb_live_scope_v39";
const insertSql="INSERT INTO phase6_private.adsb_live_scope_v39("+scopeColumns+") VALUES($1,$2,$3,$4,$5,$6,$7,false) RETURNING "+scopeColumns;
const identitySql="SELECT current_database()='neondb' AND current_user='neondb_owner' AND current_user=session_user AS exact, NOT pg_is_in_recovery() AS primary,current_setting('server_version_num')::int AS version,current_setting('transaction_read_only')='on' AS readonly, pg_backend_pid() AS pid, EXISTS(SELECT 1 FROM pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl) AS tls, clock_timestamp() AS observed";
function endpoint(c){
 const p=c?.connectionParameters;
 if(!p||p.database!=="neondb"||p.user!=="neondb_owner"||typeof p.host!=="string"||!p.host.endsWith(".neon.tech")||p.host.includes("-pooler.")||p.port!==5432)hold("OWNER_ENDPOINT");
 return p.host;
}
// Neon terminates TLS at its authenticated client endpoint. A backend
// pg_stat_ssl=false is not evidence of an unencrypted client connection.
// Require the actual pg TLS socket, CA validation and endpoint hostname on
// BOTH independent sessions. Backend TLS remains diagnostic only.
function verifyOwnerClientTls(c){
 const host=endpoint(c),stream=c?.connection?.stream;
 let verified=false;
 try{verified=stream?.encrypted===true&&stream?.authorized===true&&
  checkServerIdentity(host,stream.getPeerCertificate())===undefined;}catch{}
 if(!verified)hold("CLIENT_TLS_NOT_VERIFIED");
}
async function identity(c,readonly){
 verifyOwnerClientTls(c);
 const x=one(await c.query(identitySql));
 if(x.exact!==true||x.primary!==true||x.readonly!==readonly||!Number.isSafeInteger(x.version)||x.version<160000||x.version>=170000||!Number.isSafeInteger(x.pid)||x.pid<=0)hold("OWNER_IDENTITY");
 return {...x,clock:iso(x.observed)};
}
export function buildAdsbDisabledScopeRowV39(env,observedAtUtc){
 // The manifest, rights, scope digest and reviewer fingerprint inputs must
 // be supplied from the existing independently approved pins. Signature
 // verification alone does not certify organizational independence.
 if(!env||!["","false",undefined].includes(env.P6_ADSB_COLLECT_ENABLED))hold("COLLECTOR_NOT_DISABLED");
 let s;
 try{s=verifyAdsbLiveScopeDocumentV39(env,observedAtUtc);}catch{hold("SIGNED_SCOPE");}
 return Object.freeze({manifest_sha256:s.manifestSha256,review_sha256:s.reviewSha256,
  fids_rights_sha256:s.fidsRightsReviewSha256,valid_from_utc:s.validFromUtc,valid_until_utc:s.validUntilUtc,
  daily_max:s.dailyMax,area_ids:Object.freeze(s.areas.map(a=>a.areaId)),enabled:false});
}
function exactRow(r,w){
 if(!r||r.enabled!==false||r.manifest_sha256!==w.manifest_sha256||r.review_sha256!==w.review_sha256||r.fids_rights_sha256!==w.fids_rights_sha256||
  iso(r.valid_from_utc)!==w.valid_from_utc||iso(r.valid_until_utc)!==w.valid_until_utc||r.daily_max!==w.daily_max||
  !Array.isArray(r.area_ids)||JSON.stringify(r.area_ids)!==JSON.stringify(w.area_ids))hold("ROW_MISMATCH");
}
async function snapshot(c,row){
 const r=one(await c.query("SELECT count(*) FILTER(WHERE enabled AND revoked_at_utc IS NULL)::int active_count,count(*) FILTER(WHERE enabled AND revoked_at_utc IS NULL AND manifest_sha256=$1)::int matching_count,(SELECT count(*)::int FROM clean.adb_incident_stop WHERE NOT resolved) stops,(SELECT count(*)::int FROM phase6_private.adsb_study_request_v39 WHERE result='RESERVED') outstanding FROM clean.adb_phase6_authorization",[row.manifest_sha256]));
 if(r.active_count!==1||r.matching_count!==1||r.stops!==0||r.outstanding!==0)hold("AUTHORITY_STOP_OR_OUTSTANDING");
 const existing=await c.query(readSql);
 if(!Array.isArray(existing.rows)||existing.rows.length!==0)hold("EXISTING_SCOPE_NO_OVERWRITE");
}
async function begin(c,readonly){
 await c.query("BEGIN ISOLATION LEVEL SERIALIZABLE "+(readonly?"READ ONLY":"READ WRITE"));
 await c.query("SET LOCAL statement_timeout='12000ms'; SET LOCAL lock_timeout='2000ms'");
}
async function readOnly(c,read){
 try{await begin(c,true);return await read();}
 finally{try{await c.query("ROLLBACK");}catch{hold("READONLY_ROLLBACK_UNKNOWN");}}
}
/** Scope staging only. Default is a read-only preflight. Even apply=true
 * writes at most one disabled row. Never retries a failed/unknown COMMIT.
 * The caller must close both sessions on return or exception. The genuine
 * review bundle and real PG16 installer verification remain mandatory
 * before any production use. */
export async function stageAdsbDisabledScopeOnceV39({owner,readback,env,apply=false}={}){
 if(!owner||!readback||owner===readback||typeof apply!=="boolean"||endpoint(owner)!==endpoint(readback))hold("DISTINCT_OWNER_SESSIONS");
 const peer=await readOnly(readback,()=>identity(readback,true));
 let begun=false,commitAttempted=false,ack=false,w,clock;
 try{
  // BEGIN may have succeeded even if its acknowledgement was lost.
  begun=true;await begin(owner,!apply);
  if(apply){
   // Existing V0126/V0128 reservation lock, no competing new reservation.
   if(one(await owner.query("SELECT pg_try_advisory_xact_lock(613926,1) AS ok")).ok!==true)hold("ACTIVE_RESERVATION_LOCK");
   await owner.query("LOCK TABLE phase6_private.adsb_live_scope_v39 IN SHARE ROW EXCLUSIVE MODE NOWAIT");
  }
  const actor=await identity(owner,!apply);
  if(actor.pid===peer.pid)hold("DISTINCT_OWNER_SESSIONS");
  clock=actor.clock;
  w=buildAdsbDisabledScopeRowV39(env,clock);
  await snapshot(owner,w);
  if(!apply)return {status:"ADSB_DISABLED_SCOPE_PREFLIGHT_NO_WRITES",observedAtUtc:clock,areas:w.area_ids.length,dailyMax:w.daily_max,providerCalls:0,databaseWrites:0,collectorEnabled:false};
  exactRow(one(await owner.query(insertSql,[w.manifest_sha256,w.review_sha256,w.fids_rights_sha256,w.valid_from_utc,w.valid_until_utc,w.daily_max,w.area_ids])),w);
  commitAttempted=true;
  try{await owner.query("COMMIT");ack=true;}catch{/* outcome unknown; separate readback only */}
 }finally{
  if(begun&&!commitAttempted){try{await owner.query("ROLLBACK");}catch{hold("OWNER_ROLLBACK_UNKNOWN");}}
 }
 try{
  await readOnly(readback,async()=>{
   const after=await identity(readback,true);
   if(after.pid!==peer.pid||Date.parse(after.clock)<Date.parse(clock))hold("READBACK_SESSION_OR_CLOCK");
   exactRow(one(await readback.query(readSql)),w);
  });
 }catch{hold("COMMIT_OR_READBACK_UNKNOWN_NO_REPLAY");}
 return {status:ack?"ADSB_DISABLED_SCOPE_STAGED_READBACK_VERIFIED":"ADSB_DISABLED_SCOPE_COMMIT_ACK_UNKNOWN_EXACT_READBACK_VERIFIED",
  observedAtUtc:clock,areas:w.area_ids.length,dailyMax:w.daily_max,commitAck:ack,separateSessionReadbackVerified:true,
  providerCalls:0,disabledScopeRowVerified:true,collectorEnabled:false,activationAuthorized:false};
}

// Reuse the existing Neon endpoint identity rule. Convert only the
// canonical pooler suffix to the direct endpoint needed by the core.
export function checkedAdsbOwnerStageUrlV39(raw){
 let u;
 try{u=new URL(raw??"");}catch{return hold("OWNER_ENDPOINT");}
 if(!sameP6NeonDatabaseEndpoint(u,u)||decodeURIComponent(u.username)!=="neondb_owner"||!u.password||
    u.searchParams.getAll("sslmode").length!==1||!["require","verify-full"].includes(u.searchParams.get("sslmode"))||
    [...u.searchParams.keys()].some(k=>!["sslmode","channel_binding"].includes(k))||
    (u.searchParams.has("channel_binding")&&(u.searchParams.getAll("channel_binding").length!==1||u.searchParams.get("channel_binding")!=="require")))hold("OWNER_ENDPOINT");
 const before=new URL(u);
 u.hostname=u.hostname.replace(/-pooler\./,".");
 if(!sameP6NeonDatabaseEndpoint(u,before)||u.hostname.includes("-pooler."))hold("OWNER_ENDPOINT");
 u.searchParams.set("sslmode","verify-full");
 return u;
}
export async function runAdsbDisabledScopeOwnerV39(env,mode){
 if(!["--preflight","--stage-disabled"].includes(mode)||env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||
    !["","false",undefined].includes(env.P6_ADSB_COLLECT_ENABLED))hold("OWNER_CLI_SCOPE");
 const u=checkedAdsbOwnerStageUrlV39(env.DATABASE_URL);
 const options={connectionString:u.toString(),connectionTimeoutMillis:8000,query_timeout:25000};
 const owner=new pg.Client(options),readback=new pg.Client({...options,options:"-c default_transaction_read_only=on"});
 // Pass only the existing reviewed document inputs, never the transport key.
 const scopeEnv=Object.fromEntries(["V39_P5_MANIFEST_SHA256","V39_P5_RIGHTS_SHA256","P6_ADSB_SCOPE_BASE64",
  "P6_ADSB_SCOPE_SIGNATURE_BASE64","P6_ADSB_SCOPE_SHA256","P6_ADSB_SCOPE_REVIEWER_PUBLIC_KEY_BASE64",
  "P6_ADSB_SCOPE_REVIEWER_FINGERPRINT_SHA256","P6_ADSB_COLLECT_ENABLED"].map(k=>[k,env[k]]));
 try{
  await owner.connect();await readback.connect();
  return await stageAdsbDisabledScopeOnceV39({owner,readback,env:scopeEnv,apply:mode==="--stage-disabled"});
 }finally{await Promise.allSettled([owner.end(),readback.end()]);}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.length!==3){console.error("HOLD_ADSB_DISABLED_SCOPE_STAGE_EXPLICIT_MODE");process.exitCode=2;}
 else runAdsbDisabledScopeOwnerV39(process.env,process.argv[2]).then(r=>console.log(JSON.stringify(r))).catch(()=>{
  console.error("HOLD_ADSB_DISABLED_SCOPE_STAGE_REDACTED_READBACK_ONLY_NO_REPLAY");process.exitCode=2;
 });
}
