// Parameterized cycle/manifest scoping for exact closed-epoch retirement.
// Legacy query shape is retained ONLY for the pre-migration C1 caller.
// The runtime checks reviewed trust/pins before using an explicit namespace.
// No authority transition or retention permission is granted here.
const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
export function closedEpochScope(cycleNamespace,manifestSha256){
 if(cycleNamespace===undefined)return undefined;
 if(![1,2].includes(cycleNamespace)||!sha(manifestSha256))throw Error("HOLD_P6_PRIVATE_ADVANCE_CYCLE_SCOPE");
 return Object.freeze({cycleNamespace,manifestSha256});
}
export function scopedClosedEpochQuery(sql,params,scope,kind){
 if(!scope)return {sql,params};
 const {cycleNamespace,manifestSha256}=closedEpochScope(scope.cycleNamespace,scope.manifestSha256)??{};
 if(![1,2].includes(cycleNamespace)||!["claim","index","packet","counts","indexDelete"].includes(kind)||!Array.isArray(params)||!Number.isSafeInteger(params[0])||params[0]<1||params[0]>31)throw Error("HOLD_P6_PRIVATE_ADVANCE_CYCLE_SCOPE");
 const n=params.length+1;
 if(kind==="counts"){
  if(params.length!==1||(sql.match(/WHERE run_day_index=\$1/g)||[]).length!==3)throw Error("HOLD_P6_PRIVATE_ADVANCE_CYCLE_QUERY");
  let i=0;
  return {sql:sql.replace(/WHERE run_day_index=\$1/g,m=>m+[ " AND cycle_namespace=$2 AND manifest_sha256=$3"," AND cycle_namespace=$2"," AND manifest_sha256=$3"][i++]),params:[...params,cycleNamespace,manifestSha256]};
 }
 if(!sql.includes(" WHERE run_day_index=$1"))throw Error("HOLD_P6_PRIVATE_ADVANCE_CYCLE_QUERY");
 if(kind==="indexDelete"){
  if(params.length!==2||params[1]!==manifestSha256||!sql.includes(" AND manifest_sha256=$2"))throw Error("HOLD_P6_PRIVATE_ADVANCE_CYCLE_QUERY");
  return {sql:sql.replace(" WHERE run_day_index=$1"," WHERE run_day_index=$1 AND cycle_namespace=$3"),params:[...params,cycleNamespace]};
 }
 if(kind==="packet"){
  if(params.length<2||params[1]!==manifestSha256)throw Error("HOLD_P6_PRIVATE_ADVANCE_CYCLE_QUERY");
  return {sql:sql.replace(" WHERE run_day_index=$1"," WHERE run_day_index=$1 AND manifest_sha256=$2"),params};
 }
 const predicate=" WHERE run_day_index=$1 AND cycle_namespace=$"+n+(kind==="index"?" AND manifest_sha256=$"+(n+1):"");
 return {sql:sql.replace(" WHERE run_day_index=$1",predicate),params:[...params,cycleNamespace,...(kind==="index"?[manifestSha256]:[])]};
}
export async function queryClosedEpoch(c,sql,params,scope,kind){
 const q=scopedClosedEpochQuery(sql,params,scope,kind);return c.query(q.sql,q.params);
}

 // After namespace migration lock the sole current authority first. Only a
 // prior exact revoked archive can establish predecessor scope identity.
 // This is NOT deletion or paid authority; existing closure fences remain.
 export async function readLockedClosedEpochAuthority(c,scope,calendarSha256){
  const hold=()=>{throw Error("HOLD_P6_PRIVATE_ADVANCE_AUTHORITY_STATE_DRIFT")};
  const one=r=>r?.rowCount===1&&r.rows?.length===1?r.rows[0]:hold();
  if(!scope||!sha(calendarSha256))hold();
  const {cycleNamespace,manifestSha256}=closedEpochScope(scope.cycleNamespace,scope.manifestSha256);
  const validTime=x=>x instanceof Date&&Number.isFinite(x.getTime());
  const current=one(await c.query("SELECT cycle_namespace,manifest_sha256,calendar_hash,authorization_id,enabled,revoked_at_utc FROM clean.adb_phase6_authorization WHERE singleton_key FOR SHARE NOWAIT"));
  if(![1,2].includes(current.cycle_namespace)||!sha(current.manifest_sha256)||!sha(current.calendar_hash)||typeof current.authorization_id!=="string"||!current.authorization_id||typeof current.enabled!=="boolean"||current.revoked_at_utc!==null&&!validTime(current.revoked_at_utc)||current.enabled&&current.revoked_at_utc!==null)hold();
  if(current.cycle_namespace===cycleNamespace){
   if(current.manifest_sha256!==manifestSha256||current.calendar_hash!==calendarSha256)hold();
   return Object.freeze({enabled:current.enabled,revoked_at_utc:current.revoked_at_utc,enabled_count:Number(current.enabled)});
  }
  if(cycleNamespace!==1||current.cycle_namespace!==2||current.manifest_sha256===manifestSha256||current.calendar_hash===calendarSha256)hold();
  const archived=one(await c.query("SELECT revoked_at_utc,archived_at_utc,authorization_id,(authority_snapshot->>'enabled'='false' AND authority_snapshot->>'manifest_sha256'=manifest_sha256 AND authority_snapshot->>'calendar_hash'=calendar_hash AND authority_snapshot->>'authorization_id'=authorization_id AND authority_snapshot->>'cycle_namespace'='1' AND (authority_snapshot->>'revoked_at_utc')::timestamptz=revoked_at_utc) AS exact_snapshot FROM clean.uv022_cycle_authority_history_v39 WHERE cycle_namespace=$1 AND manifest_sha256=$2 AND calendar_hash=$3 FOR SHARE NOWAIT",[cycleNamespace,manifestSha256,calendarSha256]));
  if(archived.exact_snapshot!==true||!validTime(archived.revoked_at_utc)||!validTime(archived.archived_at_utc)||archived.archived_at_utc<archived.revoked_at_utc||typeof archived.authorization_id!=="string"||!archived.authorization_id||archived.authorization_id===current.authorization_id)hold();
  return Object.freeze({enabled:false,revoked_at_utc:archived.revoked_at_utc,enabled_count:0});
 }
