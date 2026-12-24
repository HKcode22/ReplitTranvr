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
