import {RELEASE_BRANCH} from "./uv022-release-branch.mjs";
import {protectedUv022WorkflowRefApproved} from "./uv022-branch-workflow-identity.mjs";
// Existing protected GitHub Action: REAL PostgreSQL role-session READBACK,
// with zero provider calls, zero DDL/DML and no additional role-plan secrets.
// This is an actor census only: it never grants paid/source approval, asserts
// an independently reviewed SQL-function pin, or claims full commissioning.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {pathToFileURL} from "node:url";
import {createRestrictedRolePool,productionActors} from "../server/collection/roles.mjs";
import {enrollmentFunctionPins,inspectProductionSourceStorageReadOnly} from "../server/collection/production.mjs";
import {inspectProductionPreQueueReadOnly} from "../server/collection/pre-queue.mjs";

const TARGET="HKcode22/ReplitTranvr",BRANCH=RELEASE_BRANCH;
const WF="phase6-autonomous-gh-controller-heartbeat-no-provider.yml";
export const EXISTING_ACTORS_CONFIRM="UV022_AUDIT_EXISTING_ACTORS_NO_PAID";
const sha40=x=>typeof x==="string"&&/^[a-f0-9]{40}$/.test(x);
const sha64=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
const need=(ok,stage)=>{if(!ok)throw Error("UV022_EXISTING_ACTORS_"+stage)};
const hash=x=>createHash("sha256").update(x).digest("hex");

// Existing per-role restricted credentials, not generic DATABASE_URL.
// Missing optional groups are reported independently rather than making
// PRIMARY_RETENTION, SOURCE, or PRE inaccessible as a group.
export const existingActorSlots=Object.freeze([
 Object.freeze({name:"SOURCE",actor:"SOURCE",env:"V39_P5_SOURCE_DATABASE_URL"}),
 Object.freeze({name:"PRIVATE_READER",actor:"PRIVATE_READER",env:"P6_PRIVATE_READER_DATABASE_URL"}),
 Object.freeze({name:"PREPARE",actor:"PREPARE",env:"P5_V39_PREPARE_DATABASE_URL"}),
 Object.freeze({name:"PRE",actor:"PRE",env:"P5_V39_PRE_DATABASE_URL"}),
 Object.freeze({name:"POST_REVIEW",actor:"POST_REVIEW",env:"P5_V39_OTHER_REST_REVIEW_DATABASE_URL"}),
 Object.freeze({name:"POST_RESERVE",actor:"POST_RESERVE",env:"P5_V39_OTHER_REST_RESERVE_DATABASE_URL"})
]);
export function protectedExistingActorHost(e,code){
 return !!e&&sha40(code)&&e.GITHUB_ACTIONS==="true"&&e.GITHUB_REPOSITORY===TARGET&&
  e.GITHUB_REF==="refs/heads/"+BRANCH&&protectedUv022WorkflowRefApproved(e,TARGET+"/.github/workflows/"+WF+"@refs/heads/"+BRANCH)&&
  e.GITHUB_JOB==="protected-branch-existing-actors-readonly"&&
  e.GITHUB_EVENT_NAME==="workflow_dispatch"&&e.GITHUB_RUN_ATTEMPT==="1"&&
  /^[1-9][0-9]{4,24}$/.test(e.GITHUB_RUN_ID??"")&&e.GITHUB_SHA===code&&
  e.UV022_EXISTING_ACTORS_CONFIRM===EXISTING_ACTORS_CONFIRM&&
  e.ADB_AUTO_COLLECT==="0"&&e.V39_PHASE6_PROCESS_ARMED==="0"&&
  e.NODE_TLS_REJECT_UNAUTHORIZED!=="0"&&
  !["DATABASE_URL","V39_DATABASE_RUNTIME_URL","AERODATABOX_API_KEY",
    "AERODATABOX_WEBHOOK_SECRET","RAPIDAPI_KEY","GITHUB_TOKEN","GH_TOKEN"].some(k=>e[k]);
}
// An owner-reviewed endpoint SHA may already exist for the same original
// database. If available, enforce it; absence NEVER creates a new secret
// prerequisite to a read-only actor identity check. A derived SHA below
// validates local URL shape only and is NEVER credited as independent pin.
function endpointScope(raw,reviewed){
 const u=new URL(raw),pin=hash(u.host.toLowerCase()+u.pathname);
 return {pin,reviewed:sha64(reviewed)&&reviewed===pin,
  contradicts:sha64(reviewed)&&reviewed!==pin};
}

// The original PREPARE implementation already checks four historical,
// immutable installed function-body pins before the first ENSURE call.
// Observe THAT code-owned contract during the preexisting protected,
// no-paid actor census, independently of newly introduced role-plan keys.
// This is read-only corroboration, NOT an independent new SQL approval,
// a surrogate source plan, or actor admission for paid SOURCE/PRE.
export async function observeExistingPrepareCodePinnedCatalog(client){
 need(typeof client?.query==="function","PREPARE_CATALOG_CLIENT");
 const signatures=Object.entries(enrollmentFunctionPins);
 need(signatures.length===4&&signatures.every(([sig,pin])=>
  typeof sig==="string"&&sha64(pin)),"PREPARE_CATALOG_CODE_SCOPE");
 let opened=false;
 try{
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  opened=true;
  const functions=await client.query(
   "SELECT x.sig,encode(sha256(convert_to(p.prosrc,'UTF8')),'hex') AS body_sha256,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) AS owner,has_function_privilege(current_user,p.oid,'EXECUTE') AS allowed,has_function_privilege($2,p.oid,'EXECUTE') AS source_allowed,EXISTS(SELECT 1 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE') AS public_allowed FROM unnest($1::text[]) AS x(sig) JOIN pg_proc p ON p.oid=to_regprocedure(x.sig)",
   [signatures.map(x=>x[0]),productionActors.SOURCE.group]
  );
  const grants=await client.query(
   "SELECT has_table_privilege(current_user,'clean.phase5_cd_pre_task_v39','INSERT') AS task_insert,has_table_privilege(current_user,'clean.phase5_cd_pre_task_v39','UPDATE') AS task_update,has_any_column_privilege(current_user,'clean.fids_query_response','SELECT') AS raw_read,has_any_column_privilege(current_user,'clean.flight_population','SELECT') AS member_read"
  );
  const rows=functions?.rows,one=grants?.rows?.[0];
  const validShape=Array.isArray(rows)&&functions.rowCount===4&&rows.length===4&&
   grants?.rowCount===1&&grants.rows.length===1&&one&&
   ["task_insert","task_update","raw_read","member_read"].every(k=>typeof one[k]==="boolean");
  const functionMatches=validShape?signatures.filter(([sig,pin])=>{
   const matches=rows.filter(r=>r.sig===sig);
   if(matches.length!==1)return false;
   const r=matches[0];
   return r.body_sha256===pin&&r.prosecdef===true&&
    r.owner==="phase5_cd_source_registration_owner_v39"&&
    r.allowed===true&&r.source_allowed===false&&r.public_allowed===false&&
    Array.isArray(r.proconfig)&&r.proconfig.length===1&&
    r.proconfig[0].replace(/ /g,"")==="search_path=pg_catalog,pg_temp";
  }).length:0;
  const excessDirectPrivileges=validShape?
   ["task_insert","task_update","raw_read","member_read"].filter(k=>one[k]!==false).length:4;
  const match=validShape&&functionMatches===4&&excessDirectPrivileges===0;
  return Object.freeze({
   status:match?"EXISTING_PREPARE_CODE_PINNED_SQL_MATCH_NOT_APPROVAL":
    "EXISTING_PREPARE_CODE_PINNED_SQL_HOLD",
   codePinnedFunctionsExpected:4,codePinnedFunctionsMatched:functionMatches,
   excessDirectPrivileges,
   functionAndTableAclIndependentlyReviewed:false,
   rolePlanCreated:false,paidGo:false,providerCalls:0,databaseWrites:0
  });
 }finally{
  if(opened)await client.query("ROLLBACK");
 }
}

export async function observeExistingActorSessions(e,code,{createPool=createRestrictedRolePool}={}){
 need(protectedExistingActorHost(e,code)&&typeof createPool==="function","HOST_NO_GO");
 const pinned=existingActorSlots.map(x=>e[x.env]);
 const endpoint=e.P5_PRIMARY_FIDS_EXPECTED_ENDPOINT_SHA256;
 need(endpoint===undefined||endpoint===""||sha64(endpoint),"EXISTING_ENDPOINT_PIN_INVALID");
 const observations=[];
 for(let i=0;i<existingActorSlots.length;i++){
  const slot=existingActorSlots[i],raw=pinned[i];
  if(!raw){
   observations.push(Object.freeze({actor:slot.name,status:"EXISTING_CREDENTIAL_NOT_EXPOSED_IN_THIS_JOB"}));
   continue;
  }
  let pool=null,c=null,stage="ACTOR_SESSION_HELD",step="OPEN";
  try{
   const ep=endpointScope(raw,endpoint);
   if(ep.contradicts){
    observations.push(Object.freeze({actor:slot.name,status:"EXISTING_ENDPOINT_PIN_DIFFERENT_DATABASE_NO_GO"}));
    continue;
   }
   // The existing restricted pool verifies TLS client+server boundary,
   // PostgreSQL 16, no admin attributes, exact original group and login,
   // sole SET ROLE membership and cross-role isolation before returning.
   const login=productionActors[slot.actor].login??decodeURIComponent(new URL(raw).username);
   pool=createPool({actor:slot.actor,expectedLogin:login,raw,
    endpointSha256:endpoint||ep.pin,maxConnections:1});
   c=await pool.connect();
   step="READBACK";
   const query=await c.query("SELECT current_user AS actor,session_user AS login");
   need(query?.rowCount===1&&query.rows?.length===1&&
    query.rows[0].actor===productionActors[slot.actor].group&&
    query.rows[0].login===login,"SESSION_READBACK");
   // PREPARE alone has four historical code-pinned SQL body checks already
   // enforced by its production ENSURE path. Observe them read-only under
   // its actual restricted actor; no new role plan or cross-lane veto.
   let prepareCatalog=null;
   if(slot.actor==="PREPARE"){
    try{prepareCatalog=await observeExistingPrepareCodePinnedCatalog(c)}
    catch{prepareCatalog=Object.freeze({
      status:"EXISTING_PREPARE_CODE_PINNED_SQL_UNAVAILABLE_HOLD",
      functionAndTableAclIndependentlyReviewed:false,
      rolePlanCreated:false,paidGo:false,providerCalls:0,databaseWrites:0
    })}
   }
   // A validated SOURCE/PRE session occupies the per-role pool's sole
   // connection. Destroy it first so the SAME production code-owned
   // READ ONLY preflight can acquire a fresh independently verified role
   // checkout. No private function-body/credential/endpoint leaks.
   step="CATALOG";
   let runtimeCodeVisibleSqlCatalog=null;
   if(slot.actor==="SOURCE"||slot.actor==="PRE"){
    c.release(true);c=null;
    runtimeCodeVisibleSqlCatalog=slot.actor==="SOURCE"?
     await inspectProductionSourceStorageReadOnly({pool}):
     await inspectProductionPreQueueReadOnly({pool});
   }
   stage="EXISTING_RESTRICTED_ACTOR_SESSION_VERIFIED";
   observations.push(Object.freeze({actor:slot.name,status:stage,
    existingEndpointPinMatched:ep.reviewed,
    independentFunctionAndTableContractNotVerified:true,
    ...(prepareCatalog?{prepareCodePinnedSqlCatalog:prepareCatalog}:{}),
    ...(runtimeCodeVisibleSqlCatalog?{runtimeCodeVisibleSqlCatalog}:{})}));
  }catch(error){
   // Which step failed and the error's code only: never a message, which can
   // carry an address or a login.
   const code=String(error?.code??"");
   observations.push(Object.freeze({actor:slot.name,status:stage,failedStep:step,
    errorCode:/^[A-Z0-9_]{2,80}$/.test(code)?code:"NO_CODE"}));
  }finally{
   try{c?.release(true)}catch{}
   try{await pool?.end()}catch{}
  }
 }
 // A successful session is NOT full actor commissioning: the original
 // signed function-body and table ACL approvals remain independently scoped.
 return Object.freeze({status:"EXISTING_ACTOR_SESSION_CENSUS_NOT_PAID_GO",
  actors:Object.freeze(observations),
  observed:observations.filter(x=>x.status==="EXISTING_RESTRICTED_ACTOR_SESSION_VERIFIED").length,
  missing:observations.filter(x=>x.status==="EXISTING_CREDENTIAL_NOT_EXPOSED_IN_THIS_JOB").length,
  held:observations.filter(x=>!["EXISTING_RESTRICTED_ACTOR_SESSION_VERIFIED","EXISTING_CREDENTIAL_NOT_EXPOSED_IN_THIS_JOB"].includes(x.status)).length,
  checked:observations.length,
  fullContractAndEndpointCommissioningProven:false,
  providerCalls:0,databaseWrites:0,paidGo:false,
  roleGrantsCreated:false,secretValuesPrinted:false});
}
async function main(){
 need(process.argv.length===3&&process.argv[2]==="--read-only","USAGE");
 const code=execFileSync("git",["rev-parse","HEAD"],{
  encoding:"utf8",timeout:5000,stdio:["ignore","pipe","ignore"]}).trim();
 const out=await observeExistingActorSessions(process.env,code);
 console.log(JSON.stringify(out));
 // Missing session proof never becomes a green all-actors claim.
 if(out.held||out.missing||out.observed!==out.checked)process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main().catch(()=>{console.error("UV022_EXISTING_ACTOR_READONLY_REFUSED_NO_GO");process.exitCode=2});
