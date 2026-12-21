/** Owner-only read-only PG16 ROLE EXISTENCE census. This is NOT UV022
 * protected-role commissioning and never invents reviewed role-plan pins.
 * It only narrows the observed missing-plan blocker into actual existing
 * role existence vs still-unknown grants/endpoints. */
import pg from "pg";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {productionActors,isVerifiedNeonDirectHost} from "../server/collection/roles.mjs";
const hold=x=>{throw Error("UV022_READONLY_ROLE_CATALOG_"+x)};
const names=Object.freeze(Object.entries(productionActors).map(([actor,p])=>Object.freeze({
 actor,group:p.group,login:p.login??null
})));
const allowed=Object.freeze([...new Set(names.flatMap(x=>[x.group,...(x.login?[x.login]:[])]))].sort());
// A production URL typed into the Replit editor can mistakenly be its own
// development DATABASE_URL. Compare endpoint identity without exposing URL,
// database name, password, username, hostname, or their hashes.
export function compareCandidateWorkspaceEndpoint(candidate,workspace){
 if(!candidate||typeof candidate!=="string"||!workspace||typeof workspace!=="string")
  return Object.freeze({workspaceUrlPresent:Boolean(workspace),comparable:false,identicalHostAndDb:null});
 try{
  const a=new URL(candidate),b=new URL(workspace);
  if(!["postgres:","postgresql:"].includes(a.protocol)||!["postgres:","postgresql:"].includes(b.protocol))
   return Object.freeze({workspaceUrlPresent:true,comparable:false,identicalHostAndDb:null});
  const exact=x=>[x.hostname.toLowerCase(),x.port||"5432",decodeURIComponent(x.pathname)].join("|");
  return Object.freeze({workspaceUrlPresent:true,comparable:true,identicalHostAndDb:exact(a)===exact(b)});
 }catch{return Object.freeze({workspaceUrlPresent:true,comparable:false,identicalHostAndDb:null})}
}
const sql="SELECT rolname,rolcanlogin,rolsuper,rolcreaterole,rolcreatedb,rolreplication,rolbypassrls FROM pg_catalog.pg_roles WHERE rolname=ANY($1::text[])";
// A conventional -pooler endpoint hints at transaction-mode PgBouncer.
// Absence of the label is not proof of a direct endpoint.
export const conventionalPgBouncerEndpoint=url=>{
 try{return /(?:^|[.-])pooler(?:[.-]|$)/.test(new URL(url).hostname.toLowerCase())}
 catch{return null}
};
export const readonlyCatalogSql=sql;
const expectedMemberships=Object.freeze(names.filter(x=>x.login&&x.login!==x.group));
const membershipSql="SELECT m.rolname AS login,g.rolname AS role_group,a.set_option,a.inherit_option,a.admin_option FROM pg_catalog.pg_auth_members a JOIN pg_catalog.pg_roles m ON m.oid=a.member JOIN pg_catalog.pg_roles g ON g.oid=a.roleid WHERE m.rolname=ANY($1::text[]) AND g.rolname=ANY($2::text[])";
export const readonlyMembershipSql=membershipSql;
export function summarizeExistingRoleCatalog(rows,session,membershipRows=[],clientTls={},catalogScope="DEVELOPMENT",workspaceComparison=null,endpointHost=null){
 if(!Array.isArray(membershipRows)||membershipRows.length>100||!clientTls||typeof clientTls!=="object")
  hold("MEMBERSHIP_SHAPE");
 if(!["DEVELOPMENT","PRODUCTION"].includes(catalogScope))hold("CATALOG_SCOPE");
 const members=new Map();
 const authorizedLogins=new Set(expectedMemberships.map(x=>x.login));
 const authorizedGroups=new Set(expectedMemberships.map(x=>x.group));
 for(const r of membershipRows){
  if(!r||!authorizedLogins.has(r.login)||!authorizedGroups.has(r.role_group)||
   ["set_option","inherit_option","admin_option"].some(k=>typeof r[k]!=="boolean"))
   hold("MEMBERSHIP_SHAPE");
  const key=r.login+"|"+r.role_group;
  if(members.has(key))hold("MEMBERSHIP_DUPLICATE");
  members.set(key,r);
 }
 if(!Array.isArray(rows)||rows.length>allowed.length||!session||typeof session!=="object")hold("RESULT_SHAPE");
 const seen=new Map();
 for(const r of rows){
  if(!r||!allowed.includes(r.rolname)||seen.has(r.rolname)||
   ["rolcanlogin","rolsuper","rolcreaterole","rolcreatedb","rolreplication","rolbypassrls"].some(k=>typeof r[k]!=="boolean"))
   hold("RESULT_SHAPE");
  seen.set(r.rolname,r);
 }
 const major=Number(session.versionNum);
 const tls=session.tls===true;
 const clientEncrypted=clientTls.encrypted===true,clientAuthorized=clientTls.authorized===true;
 // Neon documents direct endpoints as authenticating TLS at their proxy.
 // PostgreSQL's backend pg_stat_ssl=false is EXPECTED there. The current
 // inspected URL must still identify a direct (not transaction-pooled) Neon
 // host and its actual client TLS stream must be certificate-authorized.
 const knownNeonEdge=!tls&&clientEncrypted&&clientAuthorized&&isVerifiedNeonDirectHost(endpointHost);
 const secure=clientEncrypted&&clientAuthorized&&(tls||knownNeonEdge);
 const tlsDisposition=knownNeonEdge?"NEON_DIRECT_CERTIFIED_CLIENT_TLS_BACKEND_PROXY_TERMINATED":
   secure?"END_TO_END_TLS_OBSERVED":
   clientEncrypted&&clientAuthorized&&!tls?"CLIENT_TLS_DATABASE_BACKEND_UNVERIFIED_POSSIBLE_PROXY":
   "TRANSPORT_TLS_NOT_PROVEN";
 const roleMembershipExpectedFound=expectedMemberships.filter(x=>{
  const row=members.get(x.login+"|"+x.group);
  return row?.set_option===true&&row.inherit_option===false&&row.admin_option===false;
 }).map(x=>x.actor);
 const roleMembershipExpectedMissingOrInvalid=expectedMemberships.filter(x=>!roleMembershipExpectedFound.includes(x.actor)).map(x=>x.actor);
 const unexpectedInScopeMemberships=[...members.keys()].filter(k=>!expectedMemberships.some(x=>k===x.login+"|"+x.group)).length;
 const groups=names.map(x=>x.actor).filter((actor,i)=>seen.has(names[i].group));
 const missingGroups=names.filter(x=>!seen.has(x.group)).map(x=>x.actor);
 const presentLogins=names.filter(x=>x.login&&seen.has(x.login)).map(x=>x.actor);
 const missingLogins=names.filter(x=>x.login&&!seen.has(x.login)).map(x=>x.actor);
 const unknownLogins=names.filter(x=>!x.login).map(x=>x.actor);
 const unexpectedPrivilegeActors=names.filter(x=>{
  const r=seen.get(x.group);
  return r?.rolsuper||r?.rolcreaterole||r?.rolcreatedb||r?.rolreplication||r?.rolbypassrls;
 }).map(x=>x.actor);
 const isProduction=catalogScope==="PRODUCTION";
 return Object.freeze({
  status:!isProduction?"UV022_WORKSPACE_ROLE_CATALOG_NOT_PRODUCTION_PROOF":
    secure&&major>=160000&&major<170000?
    "UV022_PRODUCTION_ROLE_CATALOG_READONLY_NOT_COMMISSIONED":
    "UV022_PRODUCTION_ROLE_CATALOG_TLS_OR_VERSION_NO_GO",
  catalogScope,productionDatabaseIdentityIndependentlyProven:false,
  workspaceEndpointComparison:workspaceComparison&&typeof workspaceComparison==="object"?workspaceComparison:
   {workspaceUrlPresent:false,comparable:false,identicalHostAndDb:null},
  workspaceEndpointCollisionRequiresOwnerReview:catalogScope==="PRODUCTION"&&workspaceComparison?.identicalHostAndDb===true,
  // pg_stat_ssl reports the PostgreSQL backend hop, not proof that a
  // separately terminating proxy preserved transport security to the backend.
  // Replit's workspace DATABASE_URL typically names a separate development
  // Helium database and is not a production identity even if every role exists.
  connectedViaTls:tls,dbBackendTlsObserved:tls,
  clientTlsEncrypted:clientEncrypted,clientCertificateAuthorized:clientAuthorized,
  tlsDisposition,
  backendSslFalseWithVerifiedClient:clientEncrypted&&clientAuthorized&&!tls,
  backendTlsProxyOrTerminalHopUnverified:clientEncrypted&&clientAuthorized&&!tls&&!knownNeonEdge,
  documentedNeonDirectTlsTerminationObserved:knownNeonEdge,
  postgresql16:major>=160000&&major<170000,
  rolesExpected:allowed.length,rolesObserved:seen.size,
  actorGroupsFound:groups,actorGroupsMissing:missingGroups,
  requiredNamedLoginsFound:presentLogins,requiredNamedLoginsMissing:missingLogins,
  ownerSpecificLoginUnresolved:unknownLogins,
  elevatedGroupAttributesObserved:unexpectedPrivilegeActors,
  expectedLoginGroupSetMembershipFound:roleMembershipExpectedFound,
  expectedLoginGroupSetMembershipMissingOrInvalid:roleMembershipExpectedMissingOrInvalid,
  unexpectedInScopeMembershipCount:unexpectedInScopeMemberships,
  loginGroupMembershipCatalogRead:true,
  // Role membership still needs the actual distinct role session and SET ROLE
  // verification; this owner census cannot approve a group merely by reading
  // pg_auth_members under a generic workspace connection.
  roleMembershipVerified:false,exactEndpointPinVerified:false,
  functionGrantsVerified:false,tableGrantsVerified:false,retentionDueDeletionVerified:false,
  reviewedRolePlanConfigured:false,protectedStartupCommissioned:false,
  paidGoGranted:false,providerCalls:0,databaseWrites:0});
}
export async function inspectExistingRoleCatalog({connect,catalogScope="DEVELOPMENT",workspaceComparison=null,endpointHost=null}){
 if(typeof connect!=="function")hold("OWNER_CONNECTOR_REQUIRED");
 const client=await connect();let started=false;
 try{
  await client.query("BEGIN TRANSACTION READ ONLY");started=true;
  await client.query("SET LOCAL statement_timeout='8000ms'");
  const session=await client.query("SELECT current_setting('server_version_num')::int AS version_num, EXISTS (SELECT 1 FROM pg_catalog.pg_stat_ssl WHERE pid=pg_backend_pid() AND ssl) AS tls");
  if(session.rowCount!==1||session.rows.length!==1)hold("SESSION_UNVERIFIED");
  const r=await client.query(sql,[allowed]);
  if(!Array.isArray(r.rows)||r.rows.length!==r.rowCount)hold("CATALOG_SHAPE");
  const m=await client.query(membershipSql,[expectedMemberships.map(x=>x.login),expectedMemberships.map(x=>x.group)]);
  if(!Array.isArray(m.rows)||m.rows.length!==m.rowCount)hold("MEMBERSHIP_SHAPE");
  const stream=client.connection?.stream;
  return summarizeExistingRoleCatalog(r.rows,{versionNum:session.rows[0].version_num,tls:session.rows[0].tls},
   m.rows,{encrypted:stream?.encrypted===true,authorized:stream?.authorized===true},catalogScope,workspaceComparison,endpointHost);
 }finally{
  if(started)try{await client.query("ROLLBACK")}catch{}
  try{await client.end()}catch{}
 }
}
function ownerScope(env){
 if(env.ADB_AUTO_COLLECT!=="0"||env.V39_PHASE6_PROCESS_ARMED!=="0"||
   env.NODE_TLS_REJECT_UNAUTHORIZED==="0"||env.GITHUB_ACTIONS==="true"||
   !env.UV022_OWNER_READONLY_CATALOG_URL||
   env.UV022_OWNER_READONLY_CATALOG_URL.length>8192)hold("DISARMED_OWNER_SCOPE_REQUIRED");
 let u;try{u=new URL(env.UV022_OWNER_READONLY_CATALOG_URL)}catch{hold("URL_INVALID")}
 if(!["postgres:","postgresql:"].includes(u.protocol)||!u.hostname||!u.username||!u.password||
   !u.pathname||u.pathname==="/"||!["require","verify-full"].includes(u.searchParams.get("sslmode"))||
   u.hostname==="localhost"||u.hostname==="127.0.0.1")hold("TLS_URL_REQUIRED");
 const catalogScope=env.UV022_OWNER_CATALOG_SCOPE??"DEVELOPMENT";
 if(!["DEVELOPMENT","PRODUCTION"].includes(catalogScope))hold("CATALOG_SCOPE");
 return {url:env.UV022_OWNER_READONLY_CATALOG_URL,catalogScope};
}
async function main(){
 if(process.argv.length!==3||process.argv[2]!=="--inspect")hold("USAGE_INSPECT_ONLY");
 const {url,catalogScope}=ownerScope(process.env);
 const workspaceComparison=compareCandidateWorkspaceEndpoint(url,process.env.DATABASE_URL);
 const endpointHost=new URL(url).hostname.toLowerCase();
 const result=await inspectExistingRoleCatalog({catalogScope,workspaceComparison,endpointHost,connect:async()=>{
  const u=new URL(url);
  let pgUrl=url,ssl;
  if(catalogScope==="PRODUCTION"){
   // node-postgres silently overwrites explicit SSL config when the URL has
   // sslmode. Remove only that validated URL option before passing explicit
   // verified certificate/hostname TLS options. No production write occurs.
   u.searchParams.delete("sslmode");
   if([...u.searchParams.keys()].some(k=>!["channel_binding"].includes(k)))
    hold("UNREVIEWED_CONNECTION_STRING_OPTION");
   pgUrl=u.toString();ssl={rejectUnauthorized:true,servername:u.hostname};
  }
  // Replit workspace/Helium development PostgreSQL may legitimately have no
  // backend TLS. Preserve its supplied URL exactly for a *development-only*
  // role-existence inventory; it is never production commissioning evidence.
  const c=new pg.Client({connectionString:pgUrl,...(ssl?{ssl}:{}),
   connectionTimeoutMillis:5000,query_timeout:9000,application_name:"uv022-readonly-owner-catalog"});
  await c.connect();return c;
 }});
 console.log(JSON.stringify({...result,conventionalTransactionPoolerEndpoint:
  conventionalPgBouncerEndpoint(url)}));
 if(result.status==="UV022_PRODUCTION_ROLE_CATALOG_TLS_OR_VERSION_NO_GO")process.exitCode=2;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 main().catch(e=>{const msg=String(e?.message??"");
  console.error(/^UV022_READONLY_ROLE_CATALOG_[A-Z0-9_]+$/.test(msg)?msg:
   "UV022_READONLY_ROLE_CATALOG_UNAVAILABLE_NO_MUTATION");process.exitCode=2;});
